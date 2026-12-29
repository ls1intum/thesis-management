import { useId } from 'react'
import { Checkbox, Tag } from '@tumaet/ui-react'
import { TrashIcon } from '@phosphor-icons/react'
import ConfirmationButton from '@/core/components/ConfirmationButton/ConfirmationButton'
import { Person } from '@/core/ui/Person'
import { formatDateTime } from '@/core/utils/format'
import ExplainedTag from '@/thesis/components/ExplainedTag/ExplainedTag'
import { FollowUpNote, FollowUpTag } from '@/thesis/components/FeedbackIteration/FeedbackIteration'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import { ThesisFeedbackSource } from '@/thesis/requests/responses/thesis'
import {
  CATEGORY_DESCRIPTION,
  describeFeedback,
  humanizeFeedbackCategory,
  SEVERITY_DESCRIPTION,
  SEVERITY_TAG,
  SOURCE_DESCRIPTION,
  SOURCE_LABEL,
} from '@/thesis/utils/feedbackLabels'
import classes from './ThesisFeedbackOverview.module.css'

type Feedback = NonNullable<IThesis['feedback']>

interface IFeedbackItemProps {
  item: Feedback[number]
  /** All feedback on the document, to show what an entry follows up. */
  feedback: Feedback
  /** Version of the document that the entry was written about, such as "v1". */
  version: string | undefined
  /** Not given if the user must not change whether the entry is addressed. */
  onToggle?: () => unknown
  onDelete?: () => unknown
  deleting: boolean
}

/** A change that somebody asked for. */
const FeedbackItem = (props: IFeedbackItemProps) => {
  const { item, feedback, version, onToggle, onDelete, deleting } = props
  const { category, severity, generationSource } = item

  const textId = useId()

  return (
    <li className={classes.item} data-addressed={item.completedAt ? true : undefined}>
      <Checkbox
        className={classes.checkbox}
        aria-labelledby={textId}
        checked={Boolean(item.completedAt)}
        disabled={!onToggle}
        onChange={() => void onToggle?.()}
      />
      <div className={classes.body}>
        <p id={textId} className={classes.text}>
          {describeFeedback(item)}
        </p>
        <FollowUpNote {...item} feedback={feedback} />
        <div className={classes.tags}>
          {item.completedAt && (
            <Tag size='sm' severity='success'>
              Addressed
            </Tag>
          )}
          <FollowUpTag {...item} />
          {severity && (
            <ExplainedTag
              severity={SEVERITY_TAG[severity]}
              explanation={SEVERITY_DESCRIPTION[severity]}
            >
              {humanizeFeedbackCategory(severity)}
            </ExplainedTag>
          )}
          {category && (
            <ExplainedTag explanation={CATEGORY_DESCRIPTION[category]}>
              {humanizeFeedbackCategory(category)}
            </ExplainedTag>
          )}
          {generationSource && generationSource !== ThesisFeedbackSource.HUMAN && (
            <ExplainedTag explanation={SOURCE_DESCRIPTION[generationSource]}>
              {SOURCE_LABEL[generationSource]}
            </ExplainedTag>
          )}
          {version && <Tag size='sm'>{version}</Tag>}
        </div>
        <div className={classes.meta}>
          <Person user={item.requestedBy} muted />
          <span>{formatDateTime(item.requestedAt)}</span>
        </div>
      </div>
      {onDelete && (
        <ConfirmationButton
          size='small'
          severity='danger'
          variant='text'
          icon={<TrashIcon />}
          aria-label='Delete feedback'
          loading={deleting}
          confirmationTitle='Delete feedback?'
          confirmationText='This feedback entry will be removed permanently.'
          onClick={onDelete}
        />
      )}
    </li>
  )
}

export default FeedbackItem
