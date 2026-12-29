import { Button } from '@tumaet/ui-react'
import { ApiError } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { LabeledText } from '@/core/ui/rich-text/LabeledText'
import { getHtmlTextLength } from '@/core/utils/validation'
import {
  useLoadedThesisContext,
  useThesisUpdateAction,
} from '@/thesis/providers/ThesisProvider/hooks'
import type { IThesis } from '@/thesis/requests/responses/thesis'

/**
 * Shown right after an upload when an abstract was extracted that would replace the current one, so
 * the student decides about the change rather than overlooking an inline hint. Closing the dialog
 * keeps the current abstract. The dialog waits as long as it is not `enabled`.
 */
const AbstractSuggestionModal = ({ enabled }: { enabled: boolean }) => {
  const { thesis } = useLoadedThesisContext()

  const answer = async (action: 'accept' | 'dismiss') => {
    const response = await doRequest<IThesis>(
      `/v2/theses/${thesis.thesisId}/abstract-suggestion/${action}`,
      { method: 'POST', requiresAuth: true },
    )

    if (!response.ok) {
      throw new ApiError(response)
    }
    return response.data
  }

  const [accepting, accept] = useThesisUpdateAction(
    () => answer('accept'),
    'Abstract updated from the suggestion',
  )
  const [dismissing, dismiss] = useThesisUpdateAction(
    () => answer('dismiss'),
    'Abstract suggestion dismissed',
  )
  const busy = accepting || dismissing

  const currentAbstract = thesis.abstractText ?? ''

  return (
    <Modal
      title='Use the abstract extracted from your upload?'
      opened={enabled && Boolean(thesis.abstractSuggestion)}
      onClose={() => void dismiss()}
      size='large'
      closeOnOutsideClick={false}
      busy={busy}
    >
      <ModalBody
        actions={
          <>
            <Button
              severity='secondary'
              variant='outlined'
              disabled={accepting}
              loading={dismissing}
              onClick={() => void dismiss()}
            >
              Keep current
            </Button>
            <Button disabled={dismissing} loading={accepting} onClick={() => void accept()}>
              Use extracted abstract
            </Button>
          </>
        }
      >
        <p>
          We extracted this abstract from the document you just uploaded. Replace the current
          abstract with it, or keep the one you have.
        </p>
        <LabeledText label='Extracted from your upload' value={thesis.abstractSuggestion} />
        {getHtmlTextLength(currentAbstract.trim()) > 0 && (
          <LabeledText label='Current abstract (kept if you decline)' value={currentAbstract} />
        )}
      </ModalBody>
    </Modal>
  )
}

export default AbstractSuggestionModal
