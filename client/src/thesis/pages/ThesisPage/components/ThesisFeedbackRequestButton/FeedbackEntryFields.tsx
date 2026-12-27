import { useId } from 'react'
import { MagicWandIcon, TrashIcon } from '@phosphor-icons/react'
import { IconButton } from '@/core/ui/IconButton'
import { SelectField } from '@/core/ui/SelectField'
import { TextareaField } from '@/core/ui/TextareaField'
import uiClasses from '@/core/ui/ui.module.css'
import { FollowUpNote, FollowUpTag } from '@/thesis/components/FeedbackIteration/FeedbackIteration'
import type { IFeedbackEntry } from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/feedbackEntry'
import { isWritten } from '@/thesis/pages/ThesisPage/components/ThesisFeedbackRequestButton/feedbackEntry'
import {
  FEEDBACK_CATEGORY_OPTIONS,
  FEEDBACK_SEVERITY_OPTIONS,
  SEVERITY_DESCRIPTION,
} from '@/thesis/utils/feedbackLabels'
import classes from './ThesisFeedbackRequestButton.module.css'

// Both are optional, so the first option takes the choice back
const CATEGORY_OPTIONS = [
  { value: '' as const, label: 'Uncategorized' },
  ...FEEDBACK_CATEGORY_OPTIONS,
]
const SEVERITY_OPTIONS = [
  { value: '' as const, label: 'Unspecified' },
  ...FEEDBACK_SEVERITY_OPTIONS,
]

interface IFeedbackEntryFieldsProps {
  /** Starts at 1. */
  number: number
  entry: IFeedbackEntry
  error?: string
  /** The existing feedback of the thesis, to show what the entry follows up. */
  feedback: Array<{ feedbackId: string; feedback?: string }>
  onChange: (patch: Partial<IFeedbackEntry>) => void
  onRemove: () => void
  classifying: boolean
  /** Not given if the AI is not available. */
  onClassify?: () => unknown
}

/** One change that the student has to make. */
const FeedbackEntryFields = (props: IFeedbackEntryFieldsProps) => {
  const { number, entry, error, feedback, onChange, onRemove, classifying, onClassify } = props

  const titleId = useId()

  return (
    <div role='group' aria-labelledby={titleId} className={classes.entry}>
      <div className={classes.entryHeader}>
        <span id={titleId} className={classes.entryTitle}>
          Entry {number}
        </span>
        <FollowUpTag {...entry} />
        <div className={classes.entryActions}>
          {onClassify && (
            <IconButton
              label='Suggest category and severity with AI'
              icon={<MagicWandIcon />}
              disabled={!isWritten(entry)}
              loading={classifying}
              onClick={() => void onClassify()}
            />
          )}
          <IconButton
            label='Remove entry'
            icon={<TrashIcon />}
            severity='danger'
            onClick={onRemove}
          />
        </div>
      </div>
      <FollowUpNote {...entry} feedback={feedback} />
      <TextareaField
        label='What should change?'
        rows={2}
        placeholder='Describe the change you want the student to make…'
        value={entry.feedback}
        onChange={(text) => onChange({ feedback: text })}
        error={error}
      />
      <div className={uiClasses.fields}>
        <SelectField
          label='Category'
          options={CATEGORY_OPTIONS}
          value={entry.category}
          onChange={(category) => onChange({ category })}
        />
        <SelectField
          label='Severity'
          hint={entry.severity ? SEVERITY_DESCRIPTION[entry.severity] : undefined}
          options={SEVERITY_OPTIONS}
          value={entry.severity}
          onChange={(severity) => onChange({ severity })}
        />
      </div>
    </div>
  )
}

export default FeedbackEntryFields
