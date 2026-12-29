import type { RefObject } from 'react'
import { Button } from '@tumaet/ui-react'
import { useApplicationsContextUpdater } from '@/core/application/providers/ApplicationsProvider/hooks'
import type { IApplication } from '@/core/application/requests/responses/application'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { languageOptions, thesisTypeOptions } from '@/core/config/options'
import { useForm } from '@/core/hooks/form'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { CheckboxField } from '@/core/ui/CheckboxField'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { SelectField } from '@/core/ui/SelectField'
import { TextField } from '@/core/ui/TextField'
import uiClasses from '@/core/ui/ui.module.css'
import { UsersField } from '@/core/user/components/PeopleField/UsersField'
import { formatUser, getDefaultLanguage } from '@/core/utils/format'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'

interface IAcceptApplicationDialogProps {
  application: IApplication
  opened: boolean
  onClose: () => void
  /** Called with the accepted application. */
  onAccepted: (application: IApplication) => unknown
  finalFocus?: RefObject<HTMLElement | null>
}

/** Asks for the details of the thesis and accepts an application, which creates the thesis. */
export const AcceptApplicationDialog = (props: IAcceptApplicationDialogProps) => {
  const { application, opened, onClose, onAccepted, finalFocus } = props

  return (
    <Modal
      title='Accept application'
      size='medium'
      opened={opened}
      onClose={onClose}
      closeOnOutsideClick={false}
      finalFocus={finalFocus}
    >
      <AcceptForm application={application} onClose={onClose} onAccepted={onAccepted} />
    </Modal>
  )
}

interface IAcceptValues {
  title: string
  type: string | null
  language: string | null
  supervisorIds: string[]
  examinerIds: string[]
  notifyUser: boolean
  closeTopic: boolean
}

const initialValues = ({
  topic,
  thesisTitle,
  thesisType,
  user,
  researchGroup,
}: IApplication): IAcceptValues => {
  const examiners = topic?.examiners ?? []
  const headId = researchGroup?.head?.userId

  return {
    title: topic?.title ?? thesisTitle ?? '',
    // What the student applied for comes before what they study
    type:
      [thesisType, user.studyDegree].find((type) => type && GLOBAL_CONFIG.thesis_types[type]) ??
      null,
    language: getDefaultLanguage(),
    supervisorIds: (topic?.supervisors ?? []).map(({ userId }) => userId),
    examinerIds:
      examiners.length > 0 ? examiners.map(({ userId }) => userId) : headId ? [headId] : [],
    notifyUser: true,
    closeTopic: false,
  }
}

type AcceptFormProps = Pick<IAcceptApplicationDialogProps, 'application' | 'onClose' | 'onAccepted'>

const AcceptForm = ({ application, onClose, onAccepted }: AcceptFormProps) => {
  const { topic, researchGroup } = application

  const updateApplicationContext = useApplicationsContextUpdater()

  const { field, values, setValue, isDirty, submitting, onSubmit } = useForm({
    initialValues: initialValues(application),
    validate: ({ title, type, language, supervisorIds, examinerIds }) => ({
      title: title.trim() ? undefined : 'Enter a title',
      type: type ? undefined : 'Choose a thesis type',
      language: language ? undefined : 'Choose a language',
      supervisorIds: supervisorIds.length > 0 ? undefined : 'Choose at least one supervisor',
      examinerIds: examinerIds.length > 0 ? undefined : 'Choose an examiner',
    }),
  })

  const accept = async ({ title, type, ...details }: IAcceptValues) => {
    const response = await doRequest<IApplication[]>(
      `/v2/applications/${application.applicationId}/accept`,
      {
        method: 'PUT',
        requiresAuth: true,
        data: { thesisTitle: title, thesisType: type, ...details },
      },
    )

    if (!response.ok) {
      showSimpleError(getApiResponseErrorMessage(response))
      return
    }

    showSimpleSuccess('Application accepted successfully')

    for (const item of response.data) {
      updateApplicationContext(item)
      if (item.applicationId === application.applicationId) {
        onAccepted(item)
      }
    }
    onClose()
  }

  return (
    <ModalBody
      unsaved={isDirty}
      submitting={submitting}
      onSubmit={onSubmit(accept)}
      actions={
        <Button type='submit' loading={submitting}>
          Accept application
        </Button>
      }
    >
      <p>
        This creates the thesis for {formatUser(application.user) || 'Unknown person'}. You can
        still change these details there.
      </p>
      <TextField label='Thesis title' required {...field('title')} />
      <div className={uiClasses.fields}>
        <SelectField
          label='Thesis type'
          required
          options={thesisTypeOptions()}
          {...field('type')}
        />
        <SelectField
          label='Thesis language'
          required
          options={languageOptions()}
          {...field('language')}
        />
      </div>
      <UsersField
        label='Examiner'
        required
        single
        groups={['supervisor']}
        knownUsers={[
          ...(topic?.examiners ?? []),
          ...(researchGroup?.head ? [researchGroup.head] : []),
        ]}
        {...field('examinerIds')}
      />
      <UsersField
        label='Supervisors'
        required
        groups={['advisor', 'supervisor']}
        knownUsers={topic?.supervisors ?? []}
        {...field('supervisorIds')}
      />
      <CheckboxField
        label='Notify student'
        hint='The student gets an email about the decision.'
        checked={values.notifyUser}
        onChange={(notifyUser) => setValue('notifyUser', notifyUser)}
      />
      {topic && (
        <CheckboxField
          label='Close topic'
          hint='This rejects all other applications for the topic and completes its interviews.'
          checked={values.closeTopic}
          onChange={(closeTopic) => setValue('closeTopic', closeTopic)}
        />
      )}
    </ModalBody>
  )
}
