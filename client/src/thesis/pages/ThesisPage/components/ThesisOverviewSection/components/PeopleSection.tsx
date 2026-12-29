import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { Disclosure } from '@/core/ui/Disclosure'
import { Person } from '@/core/ui/Person'
import { Section } from '@/core/ui/Section'
import type { ILightUser } from '@/core/user/requests/responses/user'
import { renderCustomDataValue } from '@/core/utils/customDataLink'
import { useLoadedThesisContext } from '@/thesis/providers/ThesisProvider/hooks'
import classes from '../ThesisOverviewSection.module.css'

/** Everyone who takes part in the thesis. Supervisors can open what they need to know about a person. */
const PeopleSection = () => {
  const { thesis, access } = useLoadedThesisContext()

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
                <PersonDetails user={user} credits={thesis.metadata?.credits?.[user.userId]} />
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

interface IPersonDetailsProps {
  user: ILightUser
  /** Only students have credits, once they are entered in the configuration. */
  credits: number | undefined
}

const PersonDetails = ({ user, credits }: IPersonDetailsProps) => {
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
      {Boolean(credits) && <LabeledItem label='Credits for the thesis' value={credits} />}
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

export default PeopleSection
