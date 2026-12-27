import { isEmail, isNotEmpty, useForm } from '@mantine/form'
import type { IUpdateUserInformationPayload } from '@/core/user/requests/payloads/user'
import {
  Anchor,
  Button,
  Checkbox,
  Group,
  NumberInput,
  Select,
  Stack,
  TextInput,
  Tooltip,
  useComputedColorScheme,
  useMantineTheme,
} from '@mantine/core'
import { useAuthenticationContext, useLoggedInUser } from '@/core/hooks/authentication'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { AVAILABLE_COUNTRIES } from '@/core/config/countries'
import UploadArea from '@/core/components/UploadArea/UploadArea'
import { useEffect, useState } from 'react'
import DocumentEditor from '@/core/components/DocumentEditor/DocumentEditor'
import { useApiPdfFile } from '@/core/hooks/fetcher'
import { showSimpleError } from '@/core/utils/notification'
import { getHtmlTextLength } from '@/core/utils/validation'
import { enrollmentDateToSemester, semesterToEnrollmentDate } from '@/core/utils/converter'
import { Link } from 'react-router'
import AvatarInput from '@/core/user/components/UserInformationForm/components/AvatarInput/AvatarInput'
import StudyProgramSelect from '@/core/organization/components/StudyProgramSelect'
import { useOrganization } from '@/core/organization/hooks/useOrganization'

interface IUserInformationFormProps {
  requireCompletion: boolean
  includeAvatar?: boolean
  onComplete?: () => unknown
}

const findFileProblem = (state: ReturnType<typeof useApiPdfFile>, file: File | undefined) =>
  state === 'failed' && !file
    ? 'Your stored file could not be loaded. Reload the page or choose the file again.'
    : undefined

/**
 * User profile form shown during the application process.
 *
 * **Privacy consent checkbox and localStorage (not a GDPR issue):**
 * The `declarationOfConsentAccepted` checkbox stores its state in `localStorage` purely as a UX
 * convenience — it pre-fills the checkbox so returning users don't have to re-tick it every session.
 * This localStorage value is NOT used as proof of consent. The actual GDPR-compliant consent proof
 * is a server-side `consent_timestamp` recorded on the `Application` entity when the student
 * submits an application (see `ApplicationController.createApplication` and `ApplicationService`).
 * The application flow enforces: UserInformationForm (profile + consent checkbox) -> MotivationStep
 * (sends `consentToPrivacyPolicy: true` to server) -> server validates and records timestamp.
 */
const UserInformationForm = (props: IUserInformationFormProps) => {
  const { requireCompletion, includeAvatar, onComplete } = props

  const { updateInformation } = useAuthenticationContext()
  const user = useLoggedInUser()
  const { studyPrograms } = useOrganization()
  // Only programs that can still be selected make the field mandatory; otherwise students could not complete their profile
  const hasSelectableStudyProgram = studyPrograms.some((program) => program.active !== false)

  const form = useForm<
    Omit<IUpdateUserInformationPayload, 'enrolledAt' | 'studyProgramId'> & {
      studyProgramId: string | null
      matriculationNumber: string // read-only, synced from Keycloak, not sent to server
      email: string // read-only, synced from Keycloak, not sent to server
      semester: string
      researchGroupName: string | null
      customData: Record<string, string>
      declarationOfConsentAccepted: boolean
      avatar: File | undefined
      examinationReport: File | undefined
      cv: File | undefined
      degreeReport: File | undefined
    }
  >({
    mode: 'controlled',
    initialValues: {
      matriculationNumber: '',
      email: '',
      firstName: '',
      lastName: '',
      gender: '',
      nationality: '',
      studyDegree: '',
      studyProgramId: null,
      semester: '',
      researchGroupName: '',
      specialSkills: '',
      projects: '',
      interests: '',
      // UX convenience only: pre-fills the consent checkbox from localStorage so the user
      // doesn't have to re-tick it every session. NOT used as proof of consent — that is
      // tracked server-side via Application.consentTimestamp (GDPR Art. 7(1)).
      declarationOfConsentAccepted: localStorage.getItem('declarationOfConsentAccepted') === 'true',
      avatar: undefined,
      examinationReport: undefined,
      cv: undefined,
      degreeReport: undefined,
      customData: Object.fromEntries(
        Object.keys(GLOBAL_CONFIG.custom_data).map((key) => [key, '']),
      ),
    },
    validateInputOnBlur: true,
    validate: {
      firstName: requireCompletion ? isNotEmpty('Please state your first name') : undefined,
      lastName: requireCompletion ? isNotEmpty('Please state your last name') : undefined,
      email: requireCompletion ? isEmail('Invalid email') : undefined,
      gender: requireCompletion ? isNotEmpty('Please state your gender') : undefined,
      nationality: requireCompletion ? isNotEmpty('Please state your nationality') : undefined,
      studyDegree: requireCompletion ? isNotEmpty('Please state your study degree') : undefined,
      // an instance without a selectable study program must not lock students out of applying
      studyProgramId:
        requireCompletion && hasSelectableStudyProgram
          ? (value) => (value ? null : 'Please state your study program')
          : undefined,
      semester: requireCompletion ? isNotEmpty('Please state your semester date') : undefined,
      specialSkills: (value) => {
        if (!value && requireCompletion) {
          return 'Please state your special skills.'
        } else if (getHtmlTextLength(value) > 1000) {
          return 'The maximum allowed number of characters is 1000'
        }
      },
      interests: (value) => {
        if (!value && requireCompletion) {
          return 'Please state your interests.'
        } else if (getHtmlTextLength(value) > 1000) {
          return 'The maximum allowed number of characters is 1000'
        }
      },
      projects: (value) => {
        if (!value && requireCompletion) {
          return 'Please state your projects.'
        } else if (getHtmlTextLength(value) > 1000) {
          return 'The maximum allowed number of characters is 1000'
        }
      },
      declarationOfConsentAccepted: (value) => !value,
      examinationReport: (value) => {
        if (!value && requireCompletion) {
          return 'Please upload your examination report'
        } else if (value && value.size > 2 * 1024 ** 3) {
          return 'The examination report should not exceed 2mb'
        }
      },
      cv: (value) => {
        if (!value && requireCompletion) {
          return 'Please upload your CV.'
        } else if (value && value.size > 2 * 1024 ** 3) {
          return 'The CV should not exceed 2mb'
        }
      },
      degreeReport: (value) => {
        if (value && value.size > 2 * 1024 ** 3) {
          return 'The bachelor report should not exceed 2mb'
        }
      },
      ...Object.fromEntries(
        Object.entries(GLOBAL_CONFIG.custom_data)
          .filter(([, value]) => value.required)
          .map(([key, value]) => [
            `customData.${key}`,
            requireCompletion ? isNotEmpty(`Please state your ${value.label}`) : undefined,
          ]),
      ),
    },
  })

  const [loading, setLoading] = useState(false)
  // After saving, the server has exactly the documents of the form
  const [isSaved, setIsSaved] = useState(false)

  const theme = useMantineTheme()
  const colorScheme = useComputedColorScheme('light')

  useEffect(() => {
    form.setValues({
      email: user?.email ?? '',
      matriculationNumber: user?.matriculationNumber ?? '',
      firstName: user?.firstName ?? '',
      lastName: user?.lastName ?? '',
      gender: user?.gender ?? '',
      nationality: user?.nationality ?? '',
      studyDegree: user?.studyDegree ?? '',
      studyProgramId: user?.studyProgramId ?? null,
      semester: enrollmentDateToSemester(user?.enrolledAt)?.toString() ?? '',
      researchGroupName: user?.researchGroupName ?? '',
      specialSkills: user?.specialSkills ?? '',
      interests: user?.interests ?? '',
      projects: user?.projects ?? '',
      customData: Object.fromEntries(
        Object.keys(GLOBAL_CONFIG.custom_data).map((key) => [key, user.customData?.[key] ?? '']),
      ),
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- form is stable; including it would loop on every form value change
  }, [user])

  const cvState = useApiPdfFile(
    user.hasCv ? `/v2/users/${user.userId}/cv` : undefined,
    `cv-${user.userId}.pdf`,
    (file) => form.setFieldValue('cv', file),
  )
  const examinationReportState = useApiPdfFile(
    user.hasExaminationReport ? `/v2/users/${user.userId}/examination-report` : undefined,
    `examination-report-${user.userId}.pdf`,
    (file) => form.setFieldValue('examinationReport', file),
  )
  const degreeReportState = useApiPdfFile(
    user.hasDegreeReport ? `/v2/users/${user.userId}/degree-report` : undefined,
    `degree-report-${user.userId}.pdf`,
    (file) => form.setFieldValue('degreeReport', file),
  )

  // The server removes every document that is not sent along, so a stored one has to be here before saving
  const problemOf = (state: typeof cvState, file: File | undefined) =>
    isSaved ? undefined : findFileProblem(state, file)
  const examinationReportProblem = problemOf(examinationReportState, form.values.examinationReport)
  const cvProblem = problemOf(cvState, form.values.cv)
  const degreeReportProblem = problemOf(degreeReportState, form.values.degreeReport)
  const isFileMissing =
    [examinationReportState, cvState, degreeReportState].includes('loading') ||
    !!(examinationReportProblem ?? cvProblem ?? degreeReportProblem)

  return (
    <form
      onSubmit={form.onSubmit(async (values) => {
        setLoading(true)

        // Persist the consent checkbox state in localStorage as a UX convenience only.
        // The actual consent proof is recorded server-side when the application is submitted.
        localStorage.setItem('declarationOfConsentAccepted', 'true')

        try {
          await updateInformation(
            {
              firstName: values.firstName || null,
              lastName: values.lastName || null,
              gender: values.gender || null,
              nationality: values.nationality || null,
              studyDegree: values.studyDegree || null,
              studyProgramId: values.studyProgramId ?? null,
              enrolledAt: semesterToEnrollmentDate(values.semester),
              specialSkills: values.specialSkills || null,
              interests: values.interests || null,
              projects: values.projects || null,
              customData: values.customData,
            },
            values.avatar,
            values.examinationReport,
            values.cv,
            values.degreeReport,
          )
            .then(() => {
              setIsSaved(true)
              onComplete?.()
            })
            .catch((e) => {
              if (e instanceof Error) {
                showSimpleError(e.message)
              }
            })
        } finally {
          setLoading(false)
        }
      })}
    >
      <Stack gap='md'>
        {includeAvatar && (
          <AvatarInput
            label='Avatar'
            required={requireCompletion}
            value={form.values.avatar}
            onChange={(file) => form.setFieldValue('avatar', file)}
          />
        )}
        <Group grow align='flex-start'>
          <Tooltip label='This field is not editable because it is synchronized from your university account.'>
            <TextInput
              type='text'
              required={requireCompletion}
              placeholder='First Name'
              label='First Name'
              {...form.getInputProps('firstName')}
              readOnly={true}
              styles={() => ({
                input: {
                  backgroundColor:
                    colorScheme === 'dark' ? theme.colors.dark[7] : theme.colors.gray[1],
                  cursor: 'not-allowed',
                },
              })}
            />
          </Tooltip>
          <Tooltip label='This field is not editable because it is synchronized from your university account.'>
            <TextInput
              type='text'
              required={requireCompletion}
              placeholder='Last Name'
              label='Last Name'
              {...form.getInputProps('lastName')}
              readOnly={true}
              styles={() => ({
                input: {
                  backgroundColor:
                    colorScheme === 'dark' ? theme.colors.dark[7] : theme.colors.gray[1],
                  cursor: 'not-allowed',
                },
              })}
            />
          </Tooltip>
        </Group>
        <Group grow align='flex-start'>
          <Tooltip label='This field is not editable because it is synchronized from your university account.'>
            <TextInput
              type='email'
              required={requireCompletion}
              placeholder='your@email.com'
              label='Email'
              {...form.getInputProps('email')}
              readOnly={true}
              styles={() => ({
                input: {
                  backgroundColor:
                    colorScheme === 'dark' ? theme.colors.dark[7] : theme.colors.gray[1],
                  cursor: 'not-allowed',
                },
              })}
            />
          </Tooltip>
          <Tooltip label='This field is not editable because it is synchronized from your university account.'>
            <TextInput
              type='text'
              placeholder='Matriculation Number'
              label='Matriculation Number'
              {...form.getInputProps('matriculationNumber')}
              readOnly={true}
              styles={() => ({
                input: {
                  backgroundColor:
                    colorScheme === 'dark' ? theme.colors.dark[7] : theme.colors.gray[1],
                  cursor: 'not-allowed',
                },
              })}
            />
          </Tooltip>
        </Group>
        <Group grow align='flex-start'>
          <Select
            label='Gender'
            placeholder='Gender'
            data={Object.keys(GLOBAL_CONFIG.genders).map((key) => {
              return {
                label: GLOBAL_CONFIG.genders[key],
                value: key,
              }
            })}
            required={requireCompletion}
            searchable={true}
            {...form.getInputProps('gender')}
          />
          <Select
            label='Nationality'
            placeholder='Nationality'
            data={Object.entries(AVAILABLE_COUNTRIES).map(([key, value]) => {
              return {
                label: value,
                value: key,
              }
            })}
            required={requireCompletion}
            searchable={true}
            {...form.getInputProps('nationality')}
          />
        </Group>
        <Group grow align='flex-start'>
          <Select
            label='Current Study Degree'
            placeholder='Study Degree'
            data={Object.keys(GLOBAL_CONFIG.study_degrees).map((key) => {
              return {
                label: GLOBAL_CONFIG.study_degrees[key],
                value: key,
              }
            })}
            required={requireCompletion}
            searchable={true}
            {...form.getInputProps('studyDegree')}
          />
          <StudyProgramSelect
            label='Study Program'
            placeholder='Study Program'
            studyPrograms={studyPrograms}
            required={requireCompletion && hasSelectableStudyProgram}
            {...form.getInputProps('studyProgramId')}
          />
          <NumberInput
            required={requireCompletion}
            label='Semester in Current Study Program'
            {...form.getInputProps('semester')}
            min={1}
          />
        </Group>
        {user?.researchGroupName && (
          <Tooltip label='Your reseach group affiliation can only be changed by a group admin or general administrator.'>
            <Select
              label='Research Group'
              data={[user.researchGroupName]}
              {...form.getInputProps('researchGroupName')}
              readOnly={true}
              styles={() => ({
                input: {
                  backgroundColor:
                    colorScheme === 'dark' ? theme.colors.dark[7] : theme.colors.gray[1],
                  cursor: 'not-allowed',
                },
              })}
            />
          </Tooltip>
        )}
        {Object.entries(GLOBAL_CONFIG.custom_data).map(([key, value]) => (
          <TextInput
            key={key}
            label={value.label}
            required={value.required && requireCompletion}
            {...form.getInputProps(`customData.${key}`)}
          />
        ))}
        <DocumentEditor
          label='Interests (What are you interested in?)'
          maxLength={1000}
          required={requireCompletion}
          editMode={true}
          {...form.getInputProps('interests')}
        />
        <DocumentEditor
          label='Projects (What projects have you worked on?)'
          maxLength={1000}
          required={requireCompletion}
          editMode={true}
          {...form.getInputProps('projects')}
        />
        <DocumentEditor
          label='Special Skills (Programming languages, certificates, etc.)'
          maxLength={1000}
          required={requireCompletion}
          editMode={true}
          {...form.getInputProps('specialSkills')}
        />
        <UploadArea
          label='Examination Report'
          required={requireCompletion}
          value={form.values.examinationReport}
          loading={examinationReportState === 'loading'}
          error={examinationReportProblem}
          onChange={(file) => form.setFieldValue('examinationReport', file)}
          maxSize={2 * 1024 * 1024}
          accept='pdf'
        />
        <UploadArea
          label='CV'
          required={requireCompletion}
          value={form.values.cv}
          loading={cvState === 'loading'}
          error={cvProblem}
          onChange={(file) => form.setFieldValue('cv', file)}
          maxSize={2 * 1024 * 1024}
          accept='pdf'
        />
        {(form.values.studyDegree !== 'BACHELOR' || degreeReportState === 'failed') && (
          <UploadArea
            label='Bachelor Report'
            required={requireCompletion}
            value={form.values.degreeReport}
            loading={degreeReportState === 'loading'}
            error={degreeReportProblem}
            onChange={(file) => form.setFieldValue('degreeReport', file)}
            maxSize={2 * 1024 * 1024}
            accept='pdf'
          />
        )}
        <Checkbox
          mt='md'
          label={
            <>
              I have read the{' '}
              <Anchor component={Link} to='/privacy'>
                privacy notice
              </Anchor>{' '}
              and agree to the processing of my data.
            </>
          }
          {...form.getInputProps('declarationOfConsentAccepted', { type: 'checkbox' })}
        />
        <Group>
          <Button
            type='submit'
            ml='auto'
            disabled={!form.isValid() || isFileMissing}
            loading={loading}
          >
            Update Information
          </Button>
        </Group>
      </Stack>
    </form>
  )
}

export default UserInformationForm
