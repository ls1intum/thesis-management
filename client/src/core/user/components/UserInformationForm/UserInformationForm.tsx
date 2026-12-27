import { useRef, useState } from 'react'
import { Button } from '@tumaet/ui-react'
import { Link } from 'react-router'
import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import UploadArea from '@/core/components/UploadArea/UploadArea'
import { AVAILABLE_COUNTRIES } from '@/core/config/countries'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { useAuthenticationContext, useLoggedInUser } from '@/core/hooks/authentication'
import type { StoredFile } from '@/core/hooks/fetcher'
import { useStoredPdf } from '@/core/hooks/fetcher'
import { useForm } from '@/core/hooks/form'
import StudyProgramSelect from '@/core/organization/components/StudyProgramSelect'
import { useOrganization } from '@/core/organization/hooks/useOrganization'
import { CheckboxField } from '@/core/ui/CheckboxField'
import { NumberField } from '@/core/ui/NumberField'
import { SearchSelectField } from '@/core/ui/SearchSelectField'
import { Section } from '@/core/ui/Section'
import { SelectField } from '@/core/ui/SelectField'
import { Stack } from '@/core/ui/Stack'
import { TextField } from '@/core/ui/TextField'
import { RichTextField } from '@/core/ui/rich-text/RichTextField'
import uiClasses from '@/core/ui/ui.module.css'
import AvatarInput from '@/core/user/components/UserInformationForm/components/AvatarInput/AvatarInput'
import type { IUser } from '@/core/user/requests/responses/user'
import { enrollmentDateToSemester, semesterToEnrollmentDate } from '@/core/utils/converter'
import { formatUser } from '@/core/utils/format'
import { showSimpleError } from '@/core/utils/notification'
import { getHtmlTextLength } from '@/core/utils/validation'
import classes from './UserInformationForm.module.css'

interface IUserInformationFormProps {
  /** Everything has to be there, as for an application. */
  requireCompletion: boolean
  includeAvatar?: boolean
  submitLabel: string
  onComplete?: () => unknown
}

const MAX_TEXT_LENGTH = 1000
const MAX_FILE_SIZE = 2 * 1024 * 1024
const CONSENT_STORAGE_KEY = 'declarationOfConsentAccepted'

const optionsOf = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }))

const semesterOf = (user: IUser) =>
  user.enrolledAt ? Math.max(1, enrollmentDateToSemester(user.enrolledAt)) : null

const valuesOf = (user: IUser) => ({
  gender: user.gender ?? null,
  nationality: user.nationality ?? null,
  studyDegree: user.studyDegree ?? null,
  studyProgramId: user.studyProgramId ?? null,
  semester: semesterOf(user),
  interests: user.interests ?? '',
  projects: user.projects ?? '',
  specialSkills: user.specialSkills ?? '',
  customData: Object.fromEntries(
    Object.keys(GLOBAL_CONFIG.custom_data).map((key) => [key, user.customData?.[key] ?? '']),
  ),
  avatar: undefined as File | undefined,
  examinationReport: (user.hasExaminationReport ? 'loading' : undefined) as StoredFile,
  cv: (user.hasCv ? 'loading' : undefined) as StoredFile,
  degreeReport: (user.hasDegreeReport ? 'loading' : undefined) as StoredFile,
  // UX convenience only: pre-fills the consent checkbox from localStorage so the user
  // doesn't have to re-tick it every session. NOT used as proof of consent — that is
  // tracked server-side via Application.consentTimestamp (GDPR Art. 7(1)).
  consent: localStorage.getItem(CONSENT_STORAGE_KEY) === 'true',
})

type DocumentKey = 'examinationReport' | 'cv' | 'degreeReport'

const NOT_LOADED = 'Your stored file could not be loaded. Reload the page or choose the file again.'

const fileOf = (file: StoredFile) => (file instanceof File ? file : undefined)

/** The server removes a document that is not part of the request, so a stored one has to be here before saving. */
const findFileProblem = (file: StoredFile, missing: string | undefined) => {
  if (file === 'loading') {
    return 'Your stored file is still loading.'
  }
  if (file === 'failed') {
    return NOT_LOADED
  }
  return file ? undefined : missing
}

const findTextProblem = (text: string, missing: string | undefined) => {
  if (getHtmlTextLength(text) > MAX_TEXT_LENGTH) {
    return `Use at most ${MAX_TEXT_LENGTH} characters.`
  }
  return text ? undefined : missing
}

const customFields = Object.entries(GLOBAL_CONFIG.custom_data)

/**
 * Profile of the user, in the settings and as a step of an application.
 *
 * **Privacy consent checkbox and localStorage (not a GDPR issue):**
 * The consent checkbox stores its state in `localStorage` purely as a UX convenience — it pre-fills
 * the checkbox so returning users don't have to re-tick it every session. This localStorage value is
 * NOT used as proof of consent. The actual GDPR-compliant consent proof is a server-side
 * `consent_timestamp` recorded on the `Application` entity when the student submits an application
 * (see `ApplicationController.createApplication` and `ApplicationService`). The application flow
 * enforces: UserInformationForm (profile + consent checkbox) -> MotivationStep (sends
 * `consentToPrivacyPolicy: true` to server) -> server validates and records timestamp.
 */
const UserInformationForm = (props: IUserInformationFormProps) => {
  const { requireCompletion, includeAvatar, submitLabel, onComplete } = props

  const { updateInformation } = useAuthenticationContext()
  const user = useLoggedInUser()
  const { studyPrograms } = useOrganization()
  // Only programs that can still be selected make the field mandatory; otherwise students could not complete their profile
  const requireStudyProgram =
    requireCompletion && studyPrograms.some((program) => program.active !== false)

  const required = (message: string) => (requireCompletion ? message : undefined)

  const [initialValues] = useState(() => valuesOf(user))

  const form = useForm({
    initialValues,
    validate: (values) => ({
      gender: values.gender ? undefined : required('Choose your gender.'),
      nationality: values.nationality ? undefined : required('Choose your nationality.'),
      studyDegree: values.studyDegree ? undefined : required('Choose your current degree.'),
      studyProgramId:
        requireStudyProgram && !values.studyProgramId ? 'Choose your study program.' : undefined,
      semester: values.semester ? undefined : required('Enter your semester.'),
      // Shown at each field that is missing
      customData: customFields.some(([key, { required: x }]) => x && !values.customData[key])
        ? required('Enter your ')
        : undefined,
      interests: findTextProblem(values.interests, required('Describe your interests.')),
      projects: findTextProblem(values.projects, required('Describe your projects.')),
      specialSkills: findTextProblem(values.specialSkills, required('Describe your skills.')),
      examinationReport: findFileProblem(
        values.examinationReport,
        required('Choose your examination report.'),
      ),
      cv: findFileProblem(values.cv, required('Choose your CV.')),
      degreeReport: findFileProblem(
        values.degreeReport,
        values.studyDegree === 'BACHELOR' ? undefined : required('Choose your bachelor report.'),
      ),
      consent: values.consent ? undefined : 'Read the privacy notice and agree to it.',
    }),
  })

  /** Documents the server has although they could not be loaded. */
  const notLoaded = useRef(new Set<DocumentKey>())
  const showStored = (key: DocumentKey) => (file: StoredFile) => {
    if (file === 'failed') {
      notLoaded.current.add(key)
    }
    form.setValue(key, file)
  }

  const base = `/v2/users/${user.userId}`
  useStoredPdf(
    user.hasExaminationReport ? `${base}/examination-report` : undefined,
    `examination-report-${user.userId}.pdf`,
    showStored('examinationReport'),
  )
  useStoredPdf(user.hasCv ? `${base}/cv` : undefined, `cv-${user.userId}.pdf`, showStored('cv'))
  useStoredPdf(
    user.hasDegreeReport ? `${base}/degree-report` : undefined,
    `degree-report-${user.userId}.pdf`,
    showStored('degreeReport'),
  )

  const save = async (values: typeof form.values) => {
    // The actual consent proof is recorded server-side when the application is submitted
    localStorage.setItem(CONSENT_STORAGE_KEY, 'true')

    try {
      await updateInformation(
        {
          firstName: user.firstName || null,
          lastName: user.lastName || null,
          gender: values.gender,
          nationality: values.nationality,
          studyDegree: values.studyDegree,
          studyProgramId: values.studyProgramId,
          enrolledAt:
            user.enrolledAt && values.semester === semesterOf(user)
              ? new Date(user.enrolledAt)
              : semesterToEnrollmentDate(values.semester ?? ''),
          interests: values.interests || null,
          projects: values.projects || null,
          specialSkills: values.specialSkills || null,
          customData: values.customData,
        },
        values.avatar,
        fileOf(values.examinationReport),
        fileOf(values.cv),
        fileOf(values.degreeReport),
      )
    } catch (error) {
      showSimpleError(error instanceof Error ? error.message : 'Your data could not be saved.')
      return
    }

    form.setValue('avatar', undefined)
    // From now on, the server has exactly the documents of the form
    notLoaded.current.clear()
    onComplete?.()
  }

  const documentField = (key: DocumentKey) => {
    const { value, onChange, error } = form.field(key)
    return {
      value: fileOf(value),
      loading: value === 'loading',
      // Without its file, an empty field would mean that the stored document has to be deleted
      onChange: (file: File | undefined) =>
        onChange(file ?? (notLoaded.current.has(key) ? 'failed' : undefined)),
      error: value === 'failed' ? NOT_LOADED : error,
      accept: 'pdf',
      maxSize: MAX_FILE_SIZE,
    } as const
  }

  /** One of a few choices. In the settings it is optional, so the first option takes it back. */
  const choiceField = (key: 'gender' | 'studyDegree', labels: Record<string, string>) => {
    const { value, onChange, ...field } = form.field(key)
    const options = optionsOf(labels)
    return {
      ...field,
      required: requireCompletion,
      // The library shows a placeholder instead of an option without a value
      placeholder: requireCompletion ? 'Choose' : undefined,
      options: requireCompletion ? options : [{ value: '', label: 'Not specified' }, ...options],
      value: value ?? (requireCompletion ? null : ''),
      onChange: (next: string) => onChange(next || null),
    }
  }

  const { value: customData, error: customDataError, ...customDataField } = form.field('customData')
  const { value: consent, ...consentField } = form.field('consent')

  return (
    <form noValidate onSubmit={(event) => void form.onSubmit(save)(event)}>
      <Stack gap='md'>
        {includeAvatar && (
          <Section title='Profile picture'>
            <AvatarInput
              value={form.values.avatar}
              onChange={(file) => form.setValue('avatar', file)}
            />
          </Section>
        )}
        <Section title='University account'>
          <Stack gap='md'>
            <div className={uiClasses.fields}>
              <LabeledItem label='Name' value={formatUser(user)} />
              <LabeledItem label='Email' value={user.email ?? 'Unknown'} />
              <LabeledItem
                label='Matriculation number'
                value={user.matriculationNumber ?? 'Unknown'}
              />
              {user.researchGroupName && (
                <LabeledItem label='Research group' value={user.researchGroupName} />
              )}
            </div>
            <p className={classes.note}>
              This comes from your university account and cannot be changed here.
              {user.researchGroupName &&
                ' Your research group is set by its head or an administrator.'}
            </p>
          </Stack>
        </Section>
        <Section title='About you'>
          <div className={uiClasses.fields}>
            <SelectField label='Gender' {...choiceField('gender', GLOBAL_CONFIG.genders)} />
            <SearchSelectField
              label='Nationality'
              placeholder='Choose'
              required={requireCompletion}
              options={optionsOf(AVAILABLE_COUNTRIES)}
              {...form.field('nationality')}
            />
            {customFields.map(([key, field]) => (
              <TextField
                key={key}
                label={field.label}
                required={field.required && requireCompletion}
                {...customDataField}
                value={customData[key] ?? ''}
                onChange={(value) => customDataField.onChange({ ...customData, [key]: value })}
                error={
                  customDataError && field.required && !customData[key]
                    ? `${customDataError}${field.label}.`
                    : undefined
                }
              />
            ))}
          </div>
        </Section>
        <Section title='Studies'>
          <div className={uiClasses.fields}>
            <SelectField
              label='Current degree'
              {...choiceField('studyDegree', GLOBAL_CONFIG.study_degrees)}
            />
            <StudyProgramSelect
              label='Study program'
              placeholder='Choose'
              studyPrograms={studyPrograms}
              current={
                user.studyProgramId && user.studyProgram
                  ? { id: user.studyProgramId, name: user.studyProgram }
                  : undefined
              }
              required={requireStudyProgram}
              {...form.field('studyProgramId')}
            />
            <NumberField
              label='Semester in this program'
              required={requireCompletion}
              min={1}
              {...form.field('semester')}
            />
          </div>
        </Section>
        <Section title='Interests and experience'>
          <Stack gap='md'>
            <RichTextField
              label='Interests'
              hint='What are you interested in?'
              required={requireCompletion}
              maxLength={MAX_TEXT_LENGTH}
              {...form.field('interests')}
            />
            <RichTextField
              label='Projects'
              hint='What projects have you worked on?'
              required={requireCompletion}
              maxLength={MAX_TEXT_LENGTH}
              {...form.field('projects')}
            />
            <RichTextField
              label='Special skills'
              hint='Programming languages, certificates, and so on'
              required={requireCompletion}
              maxLength={MAX_TEXT_LENGTH}
              {...form.field('specialSkills')}
            />
          </Stack>
        </Section>
        <Section title='Documents'>
          <div className={uiClasses.fields}>
            <UploadArea
              label='Examination report'
              required={requireCompletion}
              {...documentField('examinationReport')}
            />
            <UploadArea label='CV' required={requireCompletion} {...documentField('cv')} />
            {/* A stored report has to stay visible, otherwise nobody could see why saving has to wait for it */}
            {(form.values.studyDegree !== 'BACHELOR' || form.values.degreeReport) && (
              <UploadArea
                label='Bachelor report'
                required={requireCompletion && form.values.studyDegree !== 'BACHELOR'}
                {...documentField('degreeReport')}
              />
            )}
          </div>
        </Section>
        <div className={classes.footer}>
          <CheckboxField
            label={
              <>
                I have read the{' '}
                <Link to='/privacy' target='_blank'>
                  privacy notice
                </Link>{' '}
                and agree to the processing of my data.
              </>
            }
            required
            checked={consent}
            {...consentField}
          />
          <Button type='submit' loading={form.submitting}>
            {submitLabel}
          </Button>
        </div>
      </Stack>
    </form>
  )
}

export default UserInformationForm
