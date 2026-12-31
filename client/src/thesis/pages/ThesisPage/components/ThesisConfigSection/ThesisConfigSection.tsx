import { useEffect, useRef, useState } from 'react'
import ConfirmationButton from '@/core/components/ConfirmationButton/ConfirmationButton'
import { languageOptions, thesisTypeOptions } from '@/core/config/options'
import type { ILightResearchGroup } from '@/core/group/requests/responses/researchGroup'
import { findNumberProblem } from '@/core/group/utils/validation'
import { useHasGroupAccess } from '@/core/hooks/authentication'
import type { FormErrors } from '@/core/hooks/form'
import { changesSince, useForm } from '@/core/hooks/form'
import { useSaveBar } from '@/core/hooks/save-bar'
import StudyProgramSelect from '@/core/organization/components/StudyProgramSelect'
import { useOrganization } from '@/core/organization/hooks/useOrganization'
import { ApiError, getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import { DateField } from '@/core/ui/DateField'
import { NumberField } from '@/core/ui/NumberField'
import { SearchSelectField } from '@/core/ui/SearchSelectField'
import { Section } from '@/core/ui/Section'
import { SelectField } from '@/core/ui/SelectField'
import { Stack } from '@/core/ui/Stack'
import { TagsField } from '@/core/ui/TagsField'
import { TextField } from '@/core/ui/TextField'
import uiClasses from '@/core/ui/ui.module.css'
import { UsersField } from '@/core/user/components/PeopleField/UsersField'
import { formatThesisState, formatUser } from '@/core/utils/format'
import { showSimpleError } from '@/core/utils/notification'
import CloseThesisButton from '@/thesis/pages/ThesisPage/components/CloseThesisButton/CloseThesisButton'
import ThesisVisibilitySelect from '@/thesis/pages/ThesisPage/components/ThesisVisibilitySelect/ThesisVisibilitySelect'
import {
  useLoadedThesisContext,
  useThesisUpdateAction,
} from '@/thesis/providers/ThesisProvider/hooks'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import { getThesisSubmissionPortalUrl, isThesisClosed } from '@/thesis/utils/thesis'
import AnonymizeThesisButton from './AnonymizeThesisButton'
import type { IStateChange } from './stateHistory'
import { findStateProblems } from './stateHistory'
import classes from './ThesisConfigSection.module.css'

const MAX_KEYWORDS = 2

const valuesOf = (thesis: IThesis) => ({
  title: thesis.title,
  type: thesis.type,
  language: thesis.language,
  studyProgramId: thesis.studyProgram?.id ?? null,
  visibility: thesis.visibility,
  keywords: thesis.keywords ?? [],
  startDate: thesis.startDate ? new Date(thesis.startDate) : null,
  endDate: thesis.endDate ? new Date(thesis.endDate) : null,
  studentIds: (thesis.students ?? []).map(({ userId }) => userId),
  supervisorIds: (thesis.supervisors ?? []).map(({ userId }) => userId),
  examinerIds: (thesis.examiners ?? []).map(({ userId }) => userId),
  /** Per student, `null` while the field is empty. */
  credits: {
    ...Object.fromEntries((thesis.students ?? []).map(({ userId }) => [userId, null])),
    ...thesis.metadata?.credits,
  } as Record<string, number | null>,
  researchGroupId: (thesis.researchGroup?.id ?? null) as string | null,
  states: (thesis.states ?? []).map(({ state, startedAt }): IStateChange => ({
    state,
    changedAt: new Date(startedAt),
  })),
})

type ConfigValues = ReturnType<typeof valuesOf>

const findEndDateProblem = ({ startDate, endDate }: ConfigValues) => {
  if (startDate && !endDate) {
    return 'Enter an end date as well'
  }
  return startDate && endDate && startDate > endDate
    ? 'The end cannot be before the start'
    : undefined
}

const findCreditsProblem = (credits: number | null) =>
  credits === null ? undefined : findNumberProblem(credits, 1)

const validateCredits = ({ credits }: ConfigValues) => ({
  credits: Object.values(credits).map(findCreditsProblem).find(Boolean),
})

const validateAll = (values: ConfigValues) => ({
  ...validateCredits(values),
  title: values.title.trim() ? undefined : 'Enter a title',
  type: values.type ? undefined : 'Choose a thesis type',
  language: values.language ? undefined : 'Choose a language',
  visibility: values.visibility ? undefined : 'Choose who can see the thesis',
  keywords:
    values.keywords.length > MAX_KEYWORDS ? `Use at most ${MAX_KEYWORDS} keywords` : undefined,
  startDate: values.endDate && !values.startDate ? 'Enter a start date as well' : undefined,
  endDate: findEndDateProblem(values),
  studentIds: values.studentIds.length > 0 ? undefined : 'Choose at least one student',
  supervisorIds: values.supervisorIds.length > 0 ? undefined : 'Choose at least one supervisor',
  examinerIds: values.examinerIds.length > 0 ? undefined : 'Choose an examiner',
  researchGroupId: values.researchGroupId ? undefined : 'Choose a research group',
  states: findStateProblems(values.states).find(Boolean),
})

/** Study program and credits are saved on their own, also if something else in an old thesis is not valid any more. */
const needsOnlyOwnRequests = (thesis: IThesis, values: ConfigValues) =>
  Object.keys(changesSince(valuesOf(thesis), values)).every(
    (key) => key === 'studyProgramId' || key === 'credits',
  )

/** Everything about a thesis that only supervisors, examiners and the admins of the research group change. */
const ThesisConfigSection = () => {
  const { thesis, updateThesis } = useLoadedThesisContext()

  const [initialValues] = useState(() => valuesOf(thesis))
  const form = useForm({
    initialValues,
    validate: (edited: ConfigValues): FormErrors<ConfigValues> =>
      needsOnlyOwnRequests(thesis, edited) ? validateCredits(edited) : validateAll(edited),
  })
  const { values, field, setValue, setValues, reset, isDirty } = form

  /** What is not saved yet when a part of the form is. */
  const remaining = useRef<Partial<ConfigValues>>({})

  useEffect(() => {
    reset(valuesOf(thesis))
    setValues(remaining.current)
    remaining.current = {}
  }, [thesis, reset, setValues])

  // Somebody who was just added gets a field for the credits after saving
  const students = (thesis.students ?? []).filter(({ userId }) =>
    values.studentIds.includes(userId),
  )

  const put = async (path: string, data: object) => {
    const response = await doRequest<IThesis>(`/v2/theses/${thesis.thesisId}${path}`, {
      method: 'PUT',
      requiresAuth: true,
      data,
    })

    if (!response.ok) {
      throw new ApiError(response)
    }
    return response.data
  }

  const [, save] = useThesisUpdateAction(async (edited: ConfigValues) => {
    const unsaved = changesSince(valuesOf(thesis), edited)
    let saved = thesis

    /** Study program and credits have their own requests. If a later one fails, the form keeps what is not saved. */
    const putPart = async (part: 'studyProgramId' | 'credits', path: string, data: object) => {
      saved = await put(path, data)
      delete unsaved[part]
      remaining.current = { ...unsaved }
      updateThesis(saved)
    }

    if ('studyProgramId' in unsaved) {
      await putPart('studyProgramId', '/study-program', { studyProgramId: edited.studyProgramId })
    }
    if ('credits' in unsaved) {
      await putPart('credits', '/credits', {
        credits: Object.fromEntries(Object.entries(edited.credits).filter(([, value]) => value)),
      })
    }
    // The last request replaces all other fields, also with what somebody else has changed in the meantime
    if (Object.keys(unsaved).length === 0) {
      return saved
    }

    const {
      title,
      type,
      studyProgramId: _program,
      credits: _credits,
      ...others
    } = { ...valuesOf(saved), ...unsaved }
    return put('', { thesisTitle: title, thesisType: type, ...others })
  }, 'Thesis updated successfully')

  const formProps = useSaveBar(form, save)

  // Every entry of the history shows its own message, as soon as the form shows messages for it
  const creditsField = field('credits')
  const statesField = field('states')
  const stateProblems = statesField.error ? findStateProblems(values.states) : []

  return (
    <Stack>
      <form noValidate className={classes.form} {...formProps}>
        <Section title='Thesis'>
          <Stack>
            <TextField label='Title' required maxLength={500} {...field('title')} />
            <div className={uiClasses.fields}>
              <SelectField
                label='Thesis type'
                required
                options={thesisTypeOptions()}
                {...field('type')}
              />
              <SelectField
                label='Language'
                required
                options={languageOptions()}
                {...field('language')}
              />
              <DateField label='Start date' {...field('startDate')} />
              <DateField label='End date' {...field('endDate')} />
            </div>
            <StudyProgramField
              value={values.studyProgramId}
              onChange={(studyProgramId) => setValue('studyProgramId', studyProgramId)}
            />
            <ThesisVisibilitySelect label='Visibility' {...field('visibility')} />
            <TagsField
              label='Keywords'
              hint={`At most ${MAX_KEYWORDS}. Press Enter to add one.`}
              {...field('keywords')}
            />
          </Stack>
        </Section>
        <Section title='People'>
          <Stack>
            <UsersField
              label='Students'
              required
              groups={['student']}
              knownUsers={thesis.students}
              {...field('studentIds')}
            />
            {students.length > 0 && (
              <div className={uiClasses.fields}>
                {students.map((student) => (
                  <NumberField
                    key={student.userId}
                    label={
                      students.length > 1
                        ? `Credits for ${formatUser(student)}`
                        : 'Credits for the thesis'
                    }
                    min={1}
                    value={values.credits[student.userId] ?? null}
                    onBlur={creditsField.onBlur}
                    error={
                      creditsField.error &&
                      findCreditsProblem(values.credits[student.userId] ?? null)
                    }
                    onChange={(credits) =>
                      setValue('credits', { ...values.credits, [student.userId]: credits })
                    }
                  />
                ))}
              </div>
            )}
            <UsersField
              label='Supervisors'
              required
              groups={['advisor', 'supervisor']}
              knownUsers={thesis.supervisors}
              {...field('supervisorIds')}
            />
            <UsersField
              label='Examiner'
              required
              single
              groups={['supervisor']}
              knownUsers={thesis.examiners}
              {...field('examinerIds')}
            />
            <ResearchGroupField group={thesis.researchGroup} {...field('researchGroupId')} />
          </Stack>
        </Section>
        <Section title='State history'>
          <p className={classes.note}>
            Changing a date corrects the history. It does not change the state of the thesis.
          </p>
          <div className={uiClasses.fields}>
            {values.states.map(({ state, changedAt }, index) => (
              <DateField
                key={state}
                kind='dateTime'
                label={formatThesisState(state)}
                required
                value={changedAt}
                onChange={(date) =>
                  setValue(
                    'states',
                    values.states.map((change) =>
                      change.state === state ? { state, changedAt: date } : change,
                    ),
                  )
                }
                onBlur={statesField.onBlur}
                error={stateProblems[index]}
              />
            ))}
          </div>
        </Section>
      </form>
      <OtherActions disabled={isDirty} />
    </Stack>
  )
}

interface IResearchGroupFieldProps {
  group: ILightResearchGroup | undefined
  value: string | null
  onChange: (researchGroupId: string | null) => void
  onBlur: () => void
  error: string | undefined
}

/** Only administrators can move a thesis to another research group. */
const ResearchGroupField = ({ group, ...field }: IResearchGroupFieldProps) => {
  const hasAdminAccess = useHasGroupAccess('admin')
  const [groups, setGroups] = useState<ILightResearchGroup[]>([])

  useEffect(() => {
    if (!hasAdminAccess) {
      return undefined
    }

    return doRequest<PaginationResponse<ILightResearchGroup>>(
      '/v2/research-groups',
      { method: 'GET', requiresAuth: true, params: { page: 0, limit: -1 } },
      (response) => {
        if (response.ok) {
          setGroups(response.data.content ?? [])
        } else {
          showSimpleError(getApiResponseErrorMessage(response))
        }
      },
    )
  }, [hasAdminAccess])

  if (!hasAdminAccess) {
    return (
      <TextField
        label='Research group'
        hint='Only administrators can change the research group of a thesis.'
        disabled
        value={group?.name ?? ''}
        onChange={() => undefined}
      />
    )
  }

  // The current group is there from the start, and also if it is archived
  const others = groups.filter(({ id }) => id !== group?.id)

  return (
    <SearchSelectField
      label='Research group'
      required
      options={[...(group ? [group] : []), ...others].map(({ id, name }) => ({
        value: id,
        label: name,
      }))}
      {...field}
    />
  )
}

interface IStudyProgramFieldProps {
  value: string | null
  onChange: (studyProgramId: string | null) => void
}

const StudyProgramField = ({ value, onChange }: IStudyProgramFieldProps) => {
  const { thesis } = useLoadedThesisContext()
  const { studyPrograms } = useOrganization()
  const portalUrl = getThesisSubmissionPortalUrl(thesis)
  const isSaved = value === (thesis.studyProgram?.id ?? null)

  return (
    <StudyProgramSelect
      label='Study program'
      hint={
        <>
          Decides where the final thesis is submitted
          {isSaved ? (
            <>
              :{' '}
              <a href={portalUrl} target='_blank' rel='noopener noreferrer'>
                {portalUrl}
              </a>
            </>
          ) : (
            '. The new link is shown after saving.'
          )}
        </>
      }
      studyPrograms={studyPrograms}
      current={thesis.studyProgram}
      value={value}
      onChange={onChange}
    />
  )
}

interface IOtherActionsProps {
  /** They load the thesis again, which would throw away unsaved changes. */
  disabled: boolean
}

/** Actions that take effect without the form. */
const OtherActions = ({ disabled }: IOtherActionsProps) => {
  const { thesis, access } = useLoadedThesisContext()
  const hasAdminAccess = useHasGroupAccess('admin')

  const [, previous] = [...(thesis.states ?? [])].sort(
    (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
  )

  const [reverting, revert] = useThesisUpdateAction(async () => {
    const response = await doRequest<IThesis>(`/v2/theses/${thesis.thesisId}/revert-state`, {
      method: 'POST',
      requiresAuth: true,
    })

    if (!response.ok) {
      throw new ApiError(response)
    }
    return response.data
  }, 'Thesis state reverted successfully')

  const canRevert = access.supervisor && Boolean(previous) && !thesis.anonymizedAt
  const canClose = access.supervisor && !isThesisClosed(thesis)
  const canAnonymize = hasAdminAccess && !thesis.anonymizedAt

  if (!canRevert && !canClose && !canAnonymize) {
    return null
  }

  return (
    <fieldset disabled={disabled} className={classes.otherActions}>
      <Section
        title='Other actions'
        description={
          disabled
            ? 'Save or discard your changes first.'
            : 'Each one takes effect as soon as you confirm it.'
        }
        flush
      >
        <ul className={classes.actions}>
          {canRevert && (
            <li>
              <p>
                Go back from “{formatThesisState(thesis.state)}” to “
                {formatThesisState(previous.state)}”, for example after a mistake.
              </p>
              <ConfirmationButton
                confirmationTitle='Go back to the previous state?'
                confirmationText={
                  `The thesis changes from "${formatThesisState(thesis.state)}" to "${formatThesisState(previous.state)}". ` +
                  'The assessment, the final grade and the approval of the proposal are kept.'
                }
                confirmLabel={`Change to "${formatThesisState(previous.state)}"`}
                variant='outlined'
                severity='secondary'
                loading={reverting}
                onClick={revert}
              >
                Revert to previous state
              </ConfirmationButton>
            </li>
          )}
          {canClose && (
            <li>
              <p>Close the thesis if it will not be completed.</p>
              <CloseThesisButton />
            </li>
          )}
          {canAnonymize && (
            <li>
              <p>Remove all personal data. Only the data for reports is kept.</p>
              <AnonymizeThesisButton thesis={thesis} />
            </li>
          )}
        </ul>
      </Section>
    </fieldset>
  )
}

export default ThesisConfigSection
