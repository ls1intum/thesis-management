import { useId, useRef, useState } from 'react'
import { Button, Message } from '@tumaet/ui-react'
import { ListBulletsIcon, MagicWandIcon, PlusIcon, RobotIcon } from '@phosphor-icons/react'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { ModalBody } from '@/core/ui/Modal'
import { Row } from '@/core/ui/Row'
import { formatDateTime } from '@/core/utils/format'
import AiReviewProgress from '@/thesis/components/AiReviewProgress/AiReviewProgress'
import AiReviewSummary from '@/thesis/components/AiReviewSummary/AiReviewSummary'
import FeedbackCategoryCounts from '@/thesis/components/FeedbackCategoryCounts/FeedbackCategoryCounts'
import FeedbackEntryFields from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/FeedbackEntryFields'
import SavedFeedback from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/SavedFeedback'
import type { AiDrafts } from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/useAiDrafts'
import type { EntryClassification } from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/useEntryClassification'
import type { FeedbackBatch } from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/useFeedbackBatch'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import type { FeedbackType } from '@/thesis/utils/feedbackLabels'
import { countByCategory } from '@/thesis/utils/feedbackLabels'
import classes from './ThesisFeedbackRequestButton.module.css'

interface IEntriesFormProps {
  type: FeedbackType
  feedback: NonNullable<IThesis['feedback']>
  batch: FeedbackBatch
  classification: EntryClassification
  aiDrafts: AiDrafts
  saving: boolean
  onImportNotes: () => void
  onDiscard: () => void
  onCancel: () => void
  onSave: () => unknown
}

/** Earlier and new changes, with everything that helps to write them. */
const EntriesForm = (props: IEntriesFormProps) => {
  const { type, feedback, batch, classification, aiDrafts, saving } = props
  const { onImportNotes, onDiscard, onCancel, onSave } = props

  const { entries, hasSavableWork, restoredAt } = batch
  const { review, generating } = aiDrafts

  const titleId = useId()
  const entryList = useRef<HTMLDivElement>(null)
  const [showsError, setShowsError] = useState(false)

  const save = () => {
    if (hasSavableWork) {
      void onSave()
      return
    }
    setShowsError(true)
    entryList.current?.querySelector('textarea')?.focus()
  }

  const feedbackOfType = feedback.filter((item) => item.type === type)

  return (
    <ModalBody
      actions={
        <>
          <Button severity='secondary' variant='outlined' disabled={saving} onClick={onCancel}>
            Cancel
          </Button>
          <Button loading={saving} onClick={save}>
            Request changes
          </Button>
        </>
      }
    >
      {hasSavableWork && (
        <Message severity='warn'>
          <strong>Not saved yet.</strong> The student sees nothing until you press “Request
          changes”.
          {restoredAt !== undefined && (
            <span className={classes.restored}>
              Your draft from {formatDateTime(new Date(restoredAt))} was restored.
              <Button severity='secondary' variant='outlined' size='small' onClick={onDiscard}>
                Discard draft
              </Button>
            </span>
          )}
        </Message>
      )}

      <SavedFeedback
        feedback={feedbackOfType}
        editChanges={batch.editChanges}
        onChange={batch.setEditChanges}
      />

      <h3 id={titleId} className={classes.title}>
        New changes
      </h3>
      {review && (
        <AiReviewSummary review={review} feedback={feedbackOfType}>
          <FeedbackCategoryCounts counts={countByCategory(review.drafts ?? [])} />
          <p>The entries below are drafts. Edit or remove them before you save.</p>
        </AiReviewSummary>
      )}
      <div ref={entryList} role='group' aria-labelledby={titleId} className={classes.entries}>
        {entries.map((entry, index) => (
          <FeedbackEntryFields
            key={entry.key}
            number={index + 1}
            entry={entry}
            error={
              showsError && !hasSavableWork && index === 0
                ? 'Describe at least one change.'
                : undefined
            }
            feedback={feedback}
            onChange={(patch) => batch.updateEntry(entry.key, patch)}
            onRemove={() => batch.removeEntry(entry.key)}
            classifying={classification.isClassifying(entry)}
            // Classification reads the text of the entry alone, so unlike a review it does not
            // need a document
            onClassify={
              GLOBAL_CONFIG.ai_enabled ? () => classification.classifyEntry(entry) : undefined
            }
          />
        ))}
      </div>
      <Row wrap>
        <Button
          severity='secondary'
          variant='outlined'
          size='small'
          icon={<PlusIcon />}
          onClick={batch.addEntry}
        >
          Add entry
        </Button>
        {/* Without the feature, the server does not know these requests */}
        {GLOBAL_CONFIG.ai_enabled && (
          <>
            <Button
              severity='secondary'
              variant='outlined'
              size='small'
              icon={<ListBulletsIcon />}
              onClick={onImportNotes}
            >
              Import notes
            </Button>
            <Button
              severity='secondary'
              variant='outlined'
              size='small'
              icon={<RobotIcon />}
              loading={generating}
              onClick={() => void aiDrafts.generate()}
            >
              Generate with AI
            </Button>
            {/* Only there while an entry lacks a category or a severity */}
            {(classification.hasUnclassified || classification.classifyingAll) && (
              <Button
                severity='secondary'
                variant='outlined'
                size='small'
                icon={<MagicWandIcon />}
                loading={classification.classifyingAll}
                onClick={() => void classification.classifyAll()}
              >
                Classify all
              </Button>
            )}
          </>
        )}
      </Row>
      {generating && <AiReviewProgress steps={aiDrafts.steps} total={aiDrafts.total} />}
    </ModalBody>
  )
}

export default EntriesForm
