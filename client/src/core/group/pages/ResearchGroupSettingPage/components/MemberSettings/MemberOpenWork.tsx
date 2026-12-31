import type { ReactNode } from 'react'
import { useEffect, useId, useState } from 'react'
import { WarningCircleIcon } from '@phosphor-icons/react'
import { Message } from '@tumaet/ui-react'
import { Link } from 'react-router'
import groupClasses from '@/core/group/group.module.css'
import type { IMemberOpenWork, IOpenWorkItem } from '@/core/group/requests/responses/researchGroup'
import { doRequest } from '@/core/requests/request'
import { SearchSelectField } from '@/core/ui/SearchSelectField'
import type { IWorkSuccessors } from './LeaveGroupModal'
import type { ISuccessor } from './members'
import classes from './MemberOpenWork.module.css'

interface IMemberOpenWorkProps {
  name: string
  /** Address the open work is loaded from. */
  path: string
  /** Who can take over. */
  successors: ISuccessor[]
  chosen: IWorkSuccessors
  onChoose: (chosen: IWorkSuccessors) => void
}

/** The open topics and theses of a person who leaves the group, and the choice of who takes them over. */
export const MemberOpenWork = (props: IMemberOpenWorkProps) => {
  const { name, path, successors, chosen, onChoose } = props
  const [work, setWork] = useState<IMemberOpenWork | 'failed'>()

  useEffect(
    () =>
      doRequest<IMemberOpenWork>(path, { method: 'GET', requiresAuth: true }, (response) =>
        setWork(response.ok ? response.data : 'failed'),
      ),
    [path],
  )

  if (!work) {
    return (
      <p role='status' className={groupClasses.hint}>
        Looking for open topics and theses…
      </p>
    )
  }

  if (work === 'failed') {
    return (
      <Message severity='warn' icon={<WarningCircleIcon />}>
        They might still have open theses and topics. Make sure that somebody takes care of them.
      </Message>
    )
  }

  const { topics = [], theses = [], hiddenTheses = 0, roles = [] } = work

  if (topics.length + theses.length + hiddenTheses === 0) {
    return <p role='status'>They have no open topics or theses in this group.</p>
  }

  return (
    <>
      <Message severity='warn' icon={<WarningCircleIcon />}>
        The open topics and theses below stay assigned to {name}
        {roles.length > 0 && ', unless you choose who takes them over'}.
      </Message>
      {roles.includes('EXAMINER') && (
        <SuccessorField
          label='New examiner'
          hint={`Otherwise, ${name} stays the examiner.`}
          successors={successors.filter(({ isExaminer }) => isExaminer)}
          value={chosen.examiner}
          onChange={(examiner) => onChoose({ ...chosen, examiner })}
        />
      )}
      {roles.includes('SUPERVISOR') && (
        <SuccessorField
          label='New supervisor'
          hint={`Otherwise, ${name} stays the supervisor.`}
          successors={successors}
          value={chosen.supervisor}
          onChange={(supervisor) => onChoose({ ...chosen, supervisor })}
        />
      )}
      <OpenWorkList label='Open topics' count={topics.length} items={topics} linkTo='/topics' />
      <OpenWorkList
        label='Open theses'
        count={theses.length + hiddenTheses}
        items={theses}
        linkTo='/theses'
      >
        {hiddenTheses > 0 && (
          <li>
            {hiddenTheses} {hiddenTheses === 1 ? 'thesis' : 'theses'} that you cannot open or hand
            over
          </li>
        )}
      </OpenWorkList>
    </>
  )
}

interface ISuccessorFieldProps {
  label: string
  hint: string
  successors: ISuccessor[]
  value: string | null
  onChange: (username: string | null) => void
}

const SuccessorField = ({ successors, ...field }: ISuccessorFieldProps) => (
  <SearchSelectField
    {...field}
    placeholder='Choose a member of the group'
    options={successors.map(({ username, name }) => ({
      value: username,
      label: name,
      description: username,
    }))}
  />
)

interface IOpenWorkListProps {
  label: string
  count: number
  items: IOpenWorkItem[]
  linkTo: string
  /** More entries below the items. */
  children?: ReactNode
}

const OpenWorkList = ({ label, count, items, linkTo, children }: IOpenWorkListProps) => {
  const labelId = useId()

  if (items.length === 0 && !children) {
    return null
  }

  return (
    <div>
      <p className={classes.label}>
        <span id={labelId}>{label}</span> ({count})
      </p>
      <ul aria-labelledby={labelId} className={classes.list}>
        {items.map(({ id, title }) => (
          <li key={id}>
            {/* A new tab keeps the question open */}
            <Link to={`${linkTo}/${id}`} target='_blank'>
              {title}
            </Link>
          </li>
        ))}
        {children}
      </ul>
    </div>
  )
}
