import type { ReactNode } from 'react'
import { useEffect, useId, useState } from 'react'
import { WarningCircleIcon } from '@phosphor-icons/react'
import { Message } from '@tumaet/ui-react'
import { Link } from 'react-router'
import groupClasses from '@/core/group/group.module.css'
import type { IMemberOpenWork, IOpenWorkItem } from '@/core/group/requests/responses/researchGroup'
import { doRequest } from '@/core/requests/request'
import classes from './MemberOpenWork.module.css'

interface IMemberOpenWorkProps {
  name: string
  /** Address the open work is loaded from. */
  path: string
}

/** The open topics and theses that a member is responsible for, before they leave the group. */
export const MemberOpenWork = ({ name, path }: IMemberOpenWorkProps) => {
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

  const { topics = [], theses = [], hiddenTheses = 0 } = work

  if (topics.length + theses.length + hiddenTheses === 0) {
    return <p role='status'>They have no open topics or theses in this group.</p>
  }

  return (
    <>
      <Message severity='warn' icon={<WarningCircleIcon />}>
        The open topics and theses below stay assigned to {name}. If somebody else should take over,
        change that before the removal: topics under “Manage topics”, theses through one of their
        examiners or supervisors.
      </Message>
      <OpenWorkList label='Open topics' count={topics.length} items={topics} linkTo='/topics' />
      <OpenWorkList
        label='Open theses'
        count={theses.length + hiddenTheses}
        items={theses}
        linkTo='/theses'
      >
        {hiddenTheses > 0 && (
          <li>
            {hiddenTheses} private {hiddenTheses === 1 ? 'thesis' : 'theses'} that you cannot open
          </li>
        )}
      </OpenWorkList>
    </>
  )
}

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
