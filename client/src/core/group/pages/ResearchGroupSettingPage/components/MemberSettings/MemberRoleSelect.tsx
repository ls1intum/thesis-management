import {
  Select,
  SelectList,
  SelectPopup,
  SelectPortal,
  SelectPositioner,
  SelectTrigger,
  SelectValue,
} from '@tumaet/ui-react'
import classes from './ResearchGroupMembers.module.css'

/** The groups of the server have the names of the former roles. */
export type MemberRole = 'advisor' | 'supervisor'

const MEMBER_ROLES = [
  { key: 'advisor', value: 'advisor', label: 'Supervisor' },
  { key: 'supervisor', value: 'supervisor', label: 'Examiner' },
] as const

interface IMemberRoleSelectProps {
  name: string
  value: MemberRole | null
  onChange: (role: MemberRole) => void
}

export const MemberRoleSelect = ({ name, value, onChange }: IMemberRoleSelectProps) => {
  const label = `Role of ${name}`

  return (
    <Select<MemberRole>
      items={MEMBER_ROLES}
      value={value}
      onValueChange={(next) => next !== null && next !== value && onChange(next)}
    >
      <SelectTrigger size='small' className={classes.role} aria-label={label}>
        <SelectValue placeholder='Choose a role' />
      </SelectTrigger>
      <SelectPortal>
        <SelectPositioner>
          <SelectPopup>
            <SelectList aria-label={label} />
          </SelectPopup>
        </SelectPositioner>
      </SelectPortal>
    </Select>
  )
}
