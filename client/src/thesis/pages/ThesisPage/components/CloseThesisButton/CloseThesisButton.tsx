import { XCircle } from '@phosphor-icons/react'
import ConfirmationButton from '@/core/components/ConfirmationButton/ConfirmationButton'
import { doRequest } from '@/core/requests/request'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import {
  useLoadedThesisContext,
  useThesisUpdateAction,
} from '@/thesis/providers/ThesisProvider/hooks'
import { isThesisClosed } from '@/thesis/utils/thesis'

/**
 * Closes the thesis (state DROPPED OUT) after a confirmation. Shown in the thesis page header and
 * on the configuration page, so supervisors find it without opening the configuration (#744).
 * Renders nothing for users who are not supervisors or when the thesis is already closed.
 */
const CloseThesisButton = () => {
  const { thesis, access } = useLoadedThesisContext()

  const [closing, onClose] = useThesisUpdateAction(async () => {
    const response = await doRequest<IThesis>(`/v2/theses/${thesis.thesisId}`, {
      method: 'DELETE',
      requiresAuth: true,
    })

    if (response.ok) {
      return response.data
    } else {
      throw new Error(`Failed to close thesis ${response.status}`)
    }
  }, 'Thesis closed successfully')

  if (!access.supervisor || isThesisClosed(thesis)) {
    return null
  }

  return (
    <ConfirmationButton
      confirmationText='The thesis gets the state "Dropped out". This cannot be undone.'
      confirmationTitle='Close thesis?'
      variant='outlined'
      severity='danger'
      icon={<XCircle />}
      loading={closing}
      onClick={onClose}
    >
      Close thesis
    </ConfirmationButton>
  )
}

export default CloseThesisButton
