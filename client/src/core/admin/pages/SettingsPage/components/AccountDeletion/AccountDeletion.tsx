import { useEffect, useId, useState } from 'react'
import { WarningIcon } from '@phosphor-icons/react'
import { Button, Message } from '@tumaet/ui-react'
import { useNavigate } from 'react-router'
import { useAuthenticationContext } from '@/core/hooks/authentication'
import { useForm } from '@/core/hooks/form'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Loading } from '@/core/ui/Loading'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { Row } from '@/core/ui/Row'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { TextField } from '@/core/ui/TextField'
import { formatDate } from '@/core/utils/format'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'

interface IDeletionPreview {
  canBeFullyDeleted: boolean
  retentionBlockedThesisCount: number
  earliestFullDeletionDate?: string
  isResearchGroupHead: boolean
  message?: string
}

interface IDeletionResult {
  result: string
  message: string
}

const AccountDeletion = () => {
  const [preview, setPreview] = useState<IDeletionPreview>()
  const [loadFailed, setLoadFailed] = useState(false)

  useEffect(
    () =>
      doRequest<IDeletionPreview>(
        '/v2/user-deletion/me/preview',
        {
          method: 'GET',
          requiresAuth: true,
        },
        (res) => {
          if (res.ok) {
            setPreview(res.data)
          } else {
            setLoadFailed(true)
            showSimpleError(getApiResponseErrorMessage(res))
          }
        },
      ),
    [],
  )

  return (
    <Section title='Delete account'>
      {preview ? (
        <DeletionOptions preview={preview} />
      ) : loadFailed ? (
        <p>
          What would happen to your data could not be loaded, so the account cannot be deleted right
          now. Please try again later.
        </p>
      ) : (
        <Loading>Loading account deletion</Loading>
      )}
    </Section>
  )
}

const DeletionOptions = ({ preview }: { preview: IDeletionPreview }) => {
  const [dialogOpened, setDialogOpened] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const textId = useId()
  const navigate = useNavigate()

  const canDelete = !preview.isResearchGroupHead

  const deleteAccount = async () => {
    setDeleting(true)
    try {
      const response = await doRequest<IDeletionResult>('/v2/user-deletion/me', {
        method: 'DELETE',
        requiresAuth: true,
      })
      if (response.ok) {
        setDialogOpened(false)
        showSimpleSuccess(response.data.message)
        void navigate('/logout')
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Stack>
      {preview.message && <p>{preview.message}</p>}

      {preview.isResearchGroupHead && (
        <Message severity='warn' icon={<WarningIcon />}>
          You are currently head of a research group. Transfer leadership to another member before
          deleting your account.
        </Message>
      )}

      {!preview.canBeFullyDeleted && canDelete && preview.retentionBlockedThesisCount > 0 && (
        <Message severity='info'>
          Due to legal retention requirements, {preview.retentionBlockedThesisCount} thesis
          record(s) and your profile data will be retained until{' '}
          {preview.earliestFullDeletionDate
            ? formatDate(preview.earliestFullDeletionDate)
            : 'the retention period expires'}
          . Your account will be deactivated and non-essential data deleted immediately.
        </Message>
      )}

      <Row>
        <Button
          variant='outlined'
          severity='danger'
          disabled={!canDelete}
          onClick={() => setDialogOpened(true)}
        >
          Delete account
        </Button>
      </Row>

      <Modal
        title='Delete your account?'
        opened={dialogOpened}
        onClose={() => setDialogOpened(false)}
        role='alertdialog'
        describedBy={textId}
        busy={deleting}
      >
        <DeletionForm
          textId={textId}
          canBeFullyDeleted={preview.canBeFullyDeleted}
          onCancel={() => setDialogOpened(false)}
          onDelete={deleteAccount}
        />
      </Modal>
    </Stack>
  )
}

interface IDeletionFormProps {
  textId: string
  canBeFullyDeleted: boolean
  onCancel: () => void
  onDelete: () => Promise<void>
}

const DeletionForm = ({ textId, canBeFullyDeleted, onCancel, onDelete }: IDeletionFormProps) => {
  const { user } = useAuthenticationContext()
  const fullName = `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim()

  const form = useForm({
    initialValues: { name: '' },
    validate: ({ name }) => ({
      name: name === fullName ? undefined : `Enter your full name: ${fullName}`,
    }),
  })

  return (
    <ModalBody
      onSubmit={form.onSubmit(onDelete)}
      actions={
        <>
          <Button
            variant='outlined'
            severity='secondary'
            disabled={form.submitting}
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button type='submit' severity='danger' loading={form.submitting}>
            Delete account
          </Button>
        </>
      }
    >
      <p id={textId}>
        This action cannot be undone. Your account and personal data will be{' '}
        {canBeFullyDeleted
          ? 'permanently deleted'
          : 'deactivated, with full deletion after the retention period'}
        .
      </p>
      <TextField
        label='Your full name'
        hint={`Enter “${fullName}” to confirm.`}
        autoComplete='off'
        {...form.field('name')}
      />
    </ModalBody>
  )
}

export default AccountDeletion
