import { useState } from 'react'
import { Button, ProgressBar } from '@tumaet/ui-react'
import { RobotIcon } from '@phosphor-icons/react'
import { ApiError } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { ListPaginator } from '@/core/ui/ListPaginator'
import { SearchFilters } from '@/core/ui/SearchFilters'
import { Section } from '@/core/ui/Section'
import { Segments } from '@/core/ui/Segments'
import { formatDate } from '@/core/utils/format'
import AiReviewProgress from '@/thesis/components/AiReviewProgress/AiReviewProgress'
import AiReviewSummary from '@/thesis/components/AiReviewSummary/AiReviewSummary'
import FeedbackCategoryCounts from '@/thesis/components/FeedbackCategoryCounts/FeedbackCategoryCounts'
import FeedbackItem from '@/thesis/pages/ThesisPage/components/ThesisFeedbackOverview/FeedbackItem'
import {
  getDocumentVersions,
  getVersionLabel,
} from '@/thesis/pages/ThesisPage/components/ThesisFeedbackOverview/documentVersions'
import { useAiFeedback } from '@/thesis/pages/ThesisPage/components/ThesisFeedbackOverview/useAiFeedback'
import ThesisFeedbackRequestButton from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/ThesisFeedbackRequestButton'
import {
  useLoadedThesisContext,
  useThesisUpdateAction,
} from '@/thesis/providers/ThesisProvider/hooks'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import type { FeedbackType } from '@/thesis/utils/feedbackLabels'
import {
  countByCategory,
  describeFeedback,
  FEEDBACK_CATEGORY_OPTIONS,
} from '@/thesis/utils/feedbackLabels'
import classes from './ThesisFeedbackOverview.module.css'

type Feedback = NonNullable<IThesis['feedback']>
type StateFilter = 'ALL' | 'OPEN' | 'RESOLVED'

const PAGE_SIZE = 10

const STATE_OPTIONS = [
  { value: 'ALL', label: 'All' },
  { value: 'OPEN', label: 'Open' },
  { value: 'RESOLVED', label: 'Resolved' },
] as const

interface IThesisFeedbackOverviewProps {
  type: FeedbackType
  /** The phase of the document is still running. */
  allowEdit: boolean
}

/** Changes that were requested for the proposal or the thesis, and the actions to request more. */
const ThesisFeedbackOverview = ({ type, allowEdit }: IThesisFeedbackOverviewProps) => {
  const { thesis, access } = useLoadedThesisContext()

  const aiFeedback = useAiFeedback(type)

  const feedback = (thesis.feedback ?? []).filter((item) => item.type === type)
  const versions = getDocumentVersions(thesis, type)
  const latestVersion = versions[0]

  // A summary describes one specific revision, so it only stands for the document currently on
  // screen. Once a newer proposal or thesis file is uploaded (or for legacy rows that predate
  // the version column and cannot be placed), drop it rather than passing off an obsolete score
  // as the current one. The next AI review writes a summary for the new revision.
  const review = (thesis.aiReviewSummaries ?? []).find(
    (summary) =>
      summary.type === type &&
      latestVersion !== undefined &&
      summary.documentVersionId === latestVersion &&
      (Boolean(summary.summary) || typeof summary.score === 'number'),
  )

  const canRequest = allowEdit && latestVersion !== undefined
  const canUseAi = canRequest && access.student && aiFeedback.isAvailable

  // Nothing to show, and nothing to request changes for
  if (feedback.length === 0 && !review && !canRequest) {
    return null
  }

  return (
    <Section
      title='Feedback'
      flush
      actions={
        <>
          {canUseAi && (
            <Button
              variant='outlined'
              severity='secondary'
              icon={<RobotIcon />}
              loading={aiFeedback.loading}
              onClick={() => void aiFeedback.request()}
            >
              Get AI feedback
            </Button>
          )}
          {canRequest && access.supervisor && (
            // The main action for a proposal is to accept it
            <ThesisFeedbackRequestButton
              type={type}
              variant={type === 'PROPOSAL' ? 'outlined' : undefined}
            />
          )}
        </>
      }
    >
      {(aiFeedback.loading || Boolean(review) || feedback.length === 0) && (
        <div className={classes.intro}>
          {aiFeedback.loading && (
            <AiReviewProgress steps={aiFeedback.steps} total={aiFeedback.total} />
          )}
          {review && (
            <AiReviewSummary review={review} feedback={feedback}>
              {/* Says where the score comes from. It is the AI's read of one revision at one point
                  in time, not a live verdict on the list below: supervisors keep adding entries
                  afterwards without the score moving. */}
              <p>
                {[
                  `AI review of ${getVersionLabel(versions, review.documentVersionId)}`,
                  review.updatedAt && formatDate(review.updatedAt),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </AiReviewSummary>
          )}
          {feedback.length === 0 && (
            <p>
              No changes requested yet.
              {canRequest &&
                access.supervisor &&
                ' Use “Request changes” after you have read the document.'}
            </p>
          )}
        </div>
      )}
      {feedback.length > 0 && (
        <FeedbackList type={type} feedback={feedback} versions={versions} allowEdit={allowEdit} />
      )}
    </Section>
  )
}

interface IFeedbackListProps extends IThesisFeedbackOverviewProps {
  feedback: Feedback
  versions: string[]
}

const FeedbackList = ({ type, feedback, versions, allowEdit }: IFeedbackListProps) => {
  const { thesis, access } = useLoadedThesisContext()

  const [search, setSearch] = useState('')
  const [categories, setCategories] = useState<string[]>([])
  const [state, setState] = useState<StateFilter>('ALL')
  const [chosenPage, setPage] = useState(0)

  const [toggling, toggleFeedback] = useThesisUpdateAction(async (item: Feedback[number]) => {
    const response = await doRequest<IThesis>(
      `/v2/theses/${thesis.thesisId}/feedback/${item.feedbackId}/${item.completedAt ? 'request' : 'complete'}`,
      { method: 'PUT', requiresAuth: true },
    )

    if (response.ok) {
      return response.data
    } else {
      throw new ApiError(response)
    }
  }, 'Feedback state successfully changed')

  const [deleting, deleteFeedback] = useThesisUpdateAction(async (item: Feedback[number]) => {
    const response = await doRequest<IThesis>(
      `/v2/theses/${thesis.thesisId}/feedback/${item.feedbackId}`,
      { method: 'DELETE', requiresAuth: true },
    )

    if (response.ok) {
      return response.data
    } else {
      throw new ApiError(response)
    }
  }, 'Feedback successfully deleted')

  const query = search.trim().toLowerCase()
  const found = feedback.filter(
    (item) =>
      describeFeedback(item).toLowerCase().includes(query) &&
      (categories.length === 0 || (item.category && categories.includes(item.category))) &&
      (state === 'ALL' || Boolean(item.completedAt) === (state === 'RESOLVED')),
  )
  // Entries can be deleted while the last page is open
  const page = Math.min(chosenPage, Math.max(0, Math.ceil(found.length / PAGE_SIZE) - 1))
  const addressedCount = feedback.filter((item) => item.completedAt).length

  const filterWith =
    <Value,>(change: (value: Value) => void) =>
    (value: Value) => {
      change(value)
      setPage(0)
    }

  return (
    <>
      <div className={classes.intro}>
        <div className={classes.counts}>
          <span className={classes.addressed}>
            {addressedCount} of {feedback.length} addressed
          </span>
          <ProgressBar
            size='small'
            severity='success'
            aria-label='Addressed changes'
            value={Math.round((addressedCount / feedback.length) * 100)}
            className={classes.bar}
          />
          <FeedbackCategoryCounts counts={countByCategory(feedback)} />
        </div>
        <SearchFilters
          search={{ label: 'Search feedback', value: search, onChange: filterWith(setSearch) }}
          filters={[
            {
              label: 'Category',
              options: FEEDBACK_CATEGORY_OPTIONS,
              value: categories,
              onChange: filterWith(setCategories),
            },
          ]}
        >
          <Segments
            label='Feedback to show'
            options={STATE_OPTIONS}
            value={state}
            onChange={filterWith(setState)}
          />
        </SearchFilters>
        {found.length === 0 && <p>No feedback matches the search and the filters.</p>}
      </div>
      {found.length > 0 && (
        <ul
          className={classes.list}
          aria-label={type === 'PROPOSAL' ? 'Feedback on the proposal' : 'Feedback on the thesis'}
        >
          {found.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((item) => (
            <FeedbackItem
              key={item.feedbackId}
              item={item}
              feedback={feedback}
              version={getVersionLabel(versions, item.documentVersionId)}
              onToggle={
                access.student && allowEdit && !toggling ? () => toggleFeedback(item) : undefined
              }
              onDelete={access.supervisor ? () => deleteFeedback(item) : undefined}
              deleting={deleting}
            />
          ))}
        </ul>
      )}
      <ListPaginator
        hideSingleTotal
        label='Pages of feedback'
        total={found.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
    </>
  )
}

export default ThesisFeedbackOverview
