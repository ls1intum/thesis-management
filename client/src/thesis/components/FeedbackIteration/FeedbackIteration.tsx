import { Tag } from '@tumaet/ui-react'
import { describeFeedback } from '@/thesis/utils/feedbackLabels'
import classes from './FeedbackIteration.module.css'

interface IFeedbackTextLookup {
  feedbackId: string
  feedback?: string
}

interface IFollowUp {
  followsUpId?: string | null
  deferredToSupervisor?: boolean
}

/**
 * Marks an entry that reports a defect from an earlier, already-addressed entry as recurring in a
 * newer version. A deferral is the follow-up that hands a repeatedly recurring defect to the
 * supervisor instead of explaining it once more. Renders nothing for an ordinary entry.
 */
export const FollowUpTag = ({ followsUpId, deferredToSupervisor }: IFollowUp) =>
  followsUpId && (
    <Tag size='sm' severity='warn'>
      {deferredToSupervisor ? 'Discuss with supervisor' : 'Follow-up'}
    </Tag>
  )

interface IFollowUpNoteProps extends IFollowUp {
  /** The existing feedback of the thesis, to show the text of the entry being followed up. */
  feedback: IFeedbackTextLookup[]
}

/** Explains the tag of a follow-up and shows the earlier entry. */
export const FollowUpNote = (props: IFollowUpNoteProps) => {
  const { followsUpId, deferredToSupervisor, feedback } = props

  if (!followsUpId) {
    return null
  }

  const original = feedback.find((item) => item.feedbackId === followsUpId)

  return (
    <p className={classes.note}>
      {deferredToSupervisor
        ? 'This issue kept coming back after written feedback, so it is best to talk about it.'
        : 'This issue was marked as addressed earlier, but it is still there in a newer version.'}
      {original?.feedback && ` Earlier entry: “${original.feedback}”`}
    </p>
  )
}

interface IResolvedFeedbackListProps {
  resolvedFeedbackIds?: string[] | null
  feedback: IFeedbackTextLookup[]
}

/**
 * Lists the earlier feedback entries an AI review found resolved in the reviewed version, so the
 * student sees what they fixed and not only what is still wrong. Renders nothing when there are
 * none, or when none of them still exist.
 */
export const ResolvedFeedbackList = (props: IResolvedFeedbackListProps) => {
  const { resolvedFeedbackIds, feedback } = props

  const resolved = (resolvedFeedbackIds ?? [])
    .map((id) => feedback.find((item) => item.feedbackId === id))
    .filter((item): item is IFeedbackTextLookup => Boolean(item))

  if (resolved.length === 0) {
    return null
  }

  return (
    <div className={classes.resolved}>
      <p>Resolved since the last review</p>
      <ul>
        {resolved.map((item) => (
          <li key={item.feedbackId}>{describeFeedback(item)}</li>
        ))}
      </ul>
    </div>
  )
}
