import { Button } from '@tumaet/ui-react'
import { useForm } from '@/core/hooks/form'
import { ApiError } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { CheckboxField } from '@/core/ui/CheckboxField'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { TagsField } from '@/core/ui/TagsField'
import type { IPresentationDialogProps } from '@/presentation/utils/presentation'
import { useThesisUpdateAction } from '@/thesis/providers/ThesisProvider/hooks'
import type { IThesis } from '@/thesis/requests/responses/thesis'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

interface IFormValues {
  inviteChairMembers: boolean
  inviteThesisStudents: boolean
  emails: string[]
}

const validate = ({ emails }: IFormValues) => {
  const wrong = emails.filter((email) => !EMAIL.test(email))
  return {
    emails:
      wrong.length > 0
        ? `Remove what is not an email address: ${wrong.map((email) => `“${email}”`).join(', ')}.`
        : undefined,
  }
}

/** Turns a draft into a scheduled presentation and invites people to it. */
const SchedulePresentationModal = (props: IPresentationDialogProps) => {
  const { opened, onClose, finalFocus } = props

  return (
    <Modal
      title='Schedule presentation'
      opened={opened}
      onClose={onClose}
      finalFocus={finalFocus}
      closeOnOutsideClick={false}
    >
      <ScheduleForm {...props} />
    </Modal>
  )
}

const ScheduleForm = ({ presentation, onClose, onChange }: IPresentationDialogProps) => {
  const form = useForm<IFormValues>({
    initialValues: { inviteChairMembers: true, inviteThesisStudents: true, emails: [] },
    validate,
  })
  const { inviteChairMembers, inviteThesisStudents, emails } = form.values

  const [scheduling, schedulePresentation] = useThesisUpdateAction(async () => {
    const response = await doRequest<IThesis>(
      `/v2/theses/${presentation.thesisId}/presentations/${presentation.presentationId}/schedule`,
      {
        method: 'POST',
        requiresAuth: true,
        data: { optionalAttendees: emails, inviteChairMembers, inviteThesisStudents },
      },
    )

    if (!response.ok) {
      throw new ApiError(response)
    }

    onClose()
    onChange?.()
    return response.data
  }, 'Presentation scheduled')

  const emailsField = form.field('emails')

  return (
    <ModalBody
      unsaved={form.isDirty}
      submitting={scheduling}
      onSubmit={form.onSubmit(() => schedulePresentation())}
      actions={
        <Button type='submit' loading={scheduling}>
          Schedule presentation
        </Button>
      }
    >
      <p>
        {presentation.visibility === 'PUBLIC'
          ? 'The students, supervisors and examiners of the thesis are always invited. Everyone who is invited gets an email with the date for their calendar.'
          : 'This presentation is private: only the students of the thesis get an email now. The people you invite here only hear about it if the presentation becomes public later.'}
      </p>
      <CheckboxField
        label='Invite the members of the research group'
        checked={inviteChairMembers}
        onChange={(checked) => form.setValue('inviteChairMembers', checked)}
      />
      <CheckboxField
        label='Invite students who are writing a thesis in the research group'
        checked={inviteThesisStudents}
        onChange={(checked) => form.setValue('inviteThesisStudents', checked)}
      />
      <TagsField
        label='More email addresses'
        hint='Press Enter after each address.'
        {...emailsField}
        // An address is added as a whole, so there is no reason to wait with the message
        error={validate(form.values).emails}
      />
    </ModalBody>
  )
}

export default SchedulePresentationModal
