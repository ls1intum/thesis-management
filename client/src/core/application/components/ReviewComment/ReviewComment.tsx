import { useEffect, useRef, useState } from 'react'
import { useApplicationsContextUpdater } from '@/core/application/providers/ApplicationsProvider/hooks'
import type { IApplication } from '@/core/application/requests/responses/application'
import { useDebounced } from '@/core/hooks/debounce'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { TextareaField } from '@/core/ui/TextareaField'
import { showSimpleError } from '@/core/utils/notification'

const TYPING_PAUSE = 500

interface IReviewCommentProps {
  /** Set the id of the application as `key`: leaving an application saves what was typed last. */
  application: IApplication
  onChange: (application: IApplication) => unknown
}

/** Comment about an application that students do not see. It is saved while typing. */
export const ReviewComment = ({ application, onChange }: IReviewCommentProps) => {
  const { applicationId, comment } = application

  const updateApplicationContext = useApplicationsContextUpdater()

  /** `undefined` until something is typed, so that a newer comment from the server is shown. */
  const [draft, setDraft] = useState<string>()
  const settledDraft = useDebounced(draft, TYPING_PAUSE)
  /** What the server has, or is about to have. */
  const sent = useRef(comment ?? '')
  const [failed, setFailed] = useState(false)

  const save = (text: string | undefined) => {
    if (text === undefined || text === sent.current) {
      return
    }

    const previous = sent.current
    sent.current = text

    void doRequest<IApplication>(`/v2/applications/${applicationId}/comment`, {
      method: 'PUT',
      requiresAuth: true,
      data: { comment: text },
    }).then((response) => {
      setFailed(!response.ok)
      if (response.ok) {
        updateApplicationContext(response.data)
        onChange(response.data)
      } else {
        sent.current = previous
        showSimpleError(getApiResponseErrorMessage(response))
      }
    })
  }

  useEffect(() => {
    if (draft === undefined) {
      sent.current = comment ?? ''
    }
  }, [draft, comment])

  useEffect(() => {
    save(settledDraft)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a pause in typing saves the comment
  }, [settledDraft])

  const saveDraft = useRef(() => {})
  useEffect(() => {
    saveDraft.current = () => save(draft)
  })
  useEffect(() => () => saveDraft.current(), [])

  const isSaved = draft === undefined || draft === (comment ?? '')
  const hasFailed = failed && !isSaved
  const progress = isSaved ? 'Saved automatically.' : hasFailed ? 'Not saved.' : 'Saving…'

  return (
    <TextareaField
      label='Internal comment'
      hint={`Only visible to supervisors and examiners. ${progress}`}
      error={
        hasFailed
          ? 'The comment is not saved. This is tried again when you go on typing or leave the application.'
          : undefined
      }
      rows={2}
      value={draft ?? comment ?? ''}
      onChange={setDraft}
    />
  )
}
