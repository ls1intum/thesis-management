import type { ButtonProps } from '@mantine/core'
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
const CloseThesisButton = (props: Pick<ButtonProps, 'variant' | 'size'>) => {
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
      confirmationText='Are you sure you want to close the thesis? This will set the thesis state to DROPPED OUT and cannot be undone.'
      confirmationTitle='Close Thesis'
      variant={props.variant ?? 'outline'}
      size={props.size}
      color='red'
      leftSection={<XCircle />}
      loading={closing}
      onClick={onClose}
    >
      Close Thesis
    </ConfirmationButton>
  )
}

export default CloseThesisButton
