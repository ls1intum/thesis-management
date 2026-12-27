import { useEffect, useRef, useState } from 'react'
import { Button } from '@tumaet/ui-react'
import { useNavigate } from 'react-router'
import ConfirmationButton from '@/core/components/ConfirmationButton/ConfirmationButton'
import { languageOptions, thesisTypeOptions } from '@/core/config/options'
import type { ILightResearchGroup } from '@/core/group/requests/responses/researchGroup'
import { useHasGroupAccess } from '@/core/hooks/authentication'
import { useForm } from '@/core/hooks/form'
import StudyProgramSelect from '@/core/organization/components/StudyProgramSelect'
import { useOrganization } from '@/core/organization/hooks/useOrganization'
import { ApiError, getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import { DateField } from '@/core/ui/DateField'
import { SearchSelectField } from '@/core/ui/SearchSelectField'
import { Section } from '@/core/ui/Section'
import { SelectField } from '@/core/ui/SelectField'
import { Stack } from '@/core/ui/Stack'
import { TagsField } from '@/core/ui/TagsField'
import { TextField } from '@/core/ui/TextField'
import uiClasses from '@/core/ui/ui.module.css'
import { UsersField } from '@/core/user/components/PeopleField/UsersField'
import { formatThesisState } from '@/core/utils/format'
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
  visibility: thesis.visibility,
  keywords: thesis.keywords ?? [],
  startDate: thesis.startDate ? new Date(thesis.startDate) : null,
  endDate: thesis.endDate ? new Date(thesis.endDate) : null,
  studentIds: (thesis.students ?? []).map(({ userId }) => userId),
  supervisorIds: (thesis.supervisors ?? []).map(({ userId }) => userId),
  examinerIds: (thesis.examiners ?? []).map(({ userId }) => userId),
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

const validate = (values: ConfigValues) => ({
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

/** Everything about a thesis that only supervisors and examiners change. */
const ThesisConfigSection = () => {
  const { thesis } = useLoadedThesisContext()
  const navigate = useNavigate()

  const [initialValues] = useState(() => valuesOf(thesis))
  const { values, field, setValue, reset, submitting, onSubmit } = useForm({
    initialValues,
    validate,
  })

  // The study program is saved on its own; its response must not throw away unsaved edits of the form
  const keepUnsavedEdits = useRef(false)

  useEffect(() => {
    if (keepUnsavedEdits.current) {
      keepUnsavedEdits.current = false
    } else {
      reset(valuesOf(thesis))
    }
  }, [thesis, reset])

  const [, save] = useThesisUpdateAction(async (saved: ConfigValues) => {
    const { title, type, ...others } = saved

    const response = await doRequest<IThesis>(`/v2/theses/${thesis.thesisId}`, {
      method: 'PUT',
      requiresAuth: true,
      data: { thesisTitle: title, thesisType: type, ...others },
    })

    if (!response.ok) {
      throw new ApiError(response)
    }
    void navigate(`/theses/${thesis.thesisId}`)
    return response.data
  }, 'Thesis updated successfully')

  // Every entry of the history shows its own message, as soon as the form shows messages for it
  const statesField = field('states')
  const stateProblems = statesField.error ? findStateProblems(values.states) : []

  return (
    <Stack>
      <form className={classes.form} onSubmit={(event) => void onSubmit(save)(event)}>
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
        <Button type='submit' className={classes.submit} loading={submitting}>
          Update thesis
        </Button>
      </form>
      <StudyProgramSection
        onSaved={() => {
          keepUnsavedEdits.current = true
        }}
      />
      <OtherActions />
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

const StudyProgramSection = ({ onSaved }: { onSaved: () => void }) => {
  const { thesis } = useLoadedThesisContext()
  const { studyPrograms } = useOrganization()
  const portalUrl = getThesisSubmissionPortalUrl(thesis)

  const [saving, save] = useThesisUpdateAction(async (studyProgramId: string | null) => {
    const response = await doRequest<IThesis>(`/v2/theses/${thesis.thesisId}/study-program`, {
      method: 'PUT',
      requiresAuth: true,
      data: { studyProgramId },
    })

    if (!response.ok) {
      throw new ApiError(response)
    }
    onSaved()
    return response.data
  }, 'Study program updated successfully')

  return (
    <Section title='Submission portal'>
      <p className={classes.note}>A new choice is saved at once.</p>
      <StudyProgramSelect
        label='Study program'
        hint={
          <>
            Decides where the final thesis is submitted:{' '}
            <a href={portalUrl} target='_blank' rel='noopener noreferrer'>
              {portalUrl}
            </a>
          </>
        }
        studyPrograms={studyPrograms}
        current={thesis.studyProgram}
        value={thesis.studyProgram?.id ?? null}
        onChange={(studyProgramId) => void save(studyProgramId)}
        disabled={saving}
      />
    </Section>
  )
}

/** Actions that take effect without the form. */
const OtherActions = () => {
  const { thesis } = useLoadedThesisContext()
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

  const canRevert = Boolean(previous) && !thesis.anonymizedAt
  const canClose = !isThesisClosed(thesis)
  const canAnonymize = hasAdminAccess && !thesis.anonymizedAt

  if (!canRevert && !canClose && !canAnonymize) {
    return null
  }

  return (
    <Section title='Other actions' flush>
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
  )
}

export default ThesisConfigSection
