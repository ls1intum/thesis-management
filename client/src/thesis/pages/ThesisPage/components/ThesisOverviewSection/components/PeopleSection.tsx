import type { FormEvent } from 'react'
import { useState } from 'react'
import { Button } from '@tumaet/ui-react'
import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { ApiError } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Disclosure } from '@/core/ui/Disclosure'
import { NumberField } from '@/core/ui/NumberField'
import { Person } from '@/core/ui/Person'
import { Section } from '@/core/ui/Section'
import type { ILightUser } from '@/core/user/requests/responses/user'
import { renderCustomDataValue } from '@/core/utils/customDataLink'
import {
  useLoadedThesisContext,
  useThesisUpdateAction,
} from '@/thesis/providers/ThesisProvider/hooks'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import classes from '../ThesisOverviewSection.module.css'

/** Everyone who takes part in the thesis. Supervisors can open what they need to know about a person. */
const PeopleSection = () => {
  const { thesis, access } = useLoadedThesisContext()
  /** The student whose credits are being saved. */
  const [savedStudentId, setSavedStudentId] = useState<string>()

  const [saving, saveCredits] = useThesisUpdateAction(
    async (studentId: string, credits: number | null) => {
      setSavedStudentId(studentId)
      // The request replaces the credits of all students. Without a number, there is no entry.
      const others = Object.entries(thesis.metadata?.credits ?? {}).filter(
        ([id]) => id !== studentId,
      )

      const response = await doRequest<IThesis>(`/v2/theses/${thesis.thesisId}/credits`, {
        method: 'PUT',
        requiresAuth: true,
        data: {
          credits: Object.fromEntries(credits ? [...others, [studentId, credits]] : others),
        },
      })

      if (!response.ok) {
        throw new ApiError(response)
      }
      return response.data
    },
    'Credits updated successfully',
  )

  const people = [
    ...(thesis.students ?? []).map((user) => ({ role: 'Student', user })),
    ...(thesis.supervisors ?? []).map((user) => ({ role: 'Supervisor', user })),
    ...(thesis.examiners ?? []).map((user) => ({ role: 'Examiner', user })),
  ]

  // An anonymized thesis has no people any more
  if (people.length === 0) {
    return null
  }

  return (
    <Section title='People' flush>
      <ul className={classes.people}>
        {people.map(({ role, user }) => (
          <li key={`${role}-${user.userId}`}>
            {access.supervisor ? (
              <Disclosure plain title={<Person user={user} />} meta={role}>
                <PersonDetails user={user} />
                {role === 'Student' && (
                  <Credits
                    initialValue={thesis.metadata?.credits?.[user.userId] ?? null}
                    saving={saving && savedStudentId === user.userId}
                    disabled={saving}
                    onSave={(credits) => saveCredits(user.userId, credits)}
                  />
                )}
              </Disclosure>
            ) : (
              <div className={classes.person}>
                <Person user={user} />
                <span className={classes.muted}>{role}</span>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Section>
  )
}

const PersonDetails = ({ user }: { user: ILightUser }) => {
  const { universityId, matriculationNumber, email, studyProgram, studyDegree } = user
  const study = [studyProgram, GLOBAL_CONFIG.study_degrees[studyDegree ?? ''] ?? studyDegree]
    .filter(Boolean)
    .join(' ')

  return (
    <>
      <LabeledItem label='University ID' value={universityId} copyText={universityId} />
      {matriculationNumber && (
        <LabeledItem
          label='Matriculation number'
          value={matriculationNumber}
          copyText={matriculationNumber}
        />
      )}
      {email && <LabeledItem label='Email' value={email} copyText={email} />}
      {study && <LabeledItem label='Study program' value={study} />}
      {Object.entries(user.customData ?? {}).map(([key, value]) => (
        <LabeledItem
          key={key}
          label={GLOBAL_CONFIG.custom_data[key]?.label ?? key}
          value={renderCustomDataValue(key, value)}
        />
      ))}
    </>
  )
}

interface ICreditsProps {
  initialValue: number | null
  saving: boolean
  /** Those of another student are being saved: both requests at once would overwrite each other. */
  disabled: boolean
  onSave: (credits: number | null) => void
}

const Credits = ({ initialValue, saving, disabled, onSave }: ICreditsProps) => {
  const [credits, setCredits] = useState(initialValue)

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    onSave(credits)
  }

  return (
    <form className={classes.credits} onSubmit={onSubmit}>
      <NumberField label='Credits for the thesis' min={1} value={credits} onChange={setCredits} />
      <Button
        type='submit'
        size='small'
        variant='outlined'
        severity='secondary'
        loading={saving}
        disabled={disabled}
      >
        Save credits
      </Button>
    </form>
  )
}

export default PeopleSection
