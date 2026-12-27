import { useEffect, useRef, useState } from 'react'
import { Button, buttonAttributes, Skeleton } from '@tumaet/ui-react'
import { Link } from 'react-router'
import type { ITask } from '@/core/admin/requests/responses/dashboard'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Section } from '@/core/ui/Section'
import { showSimpleError } from '@/core/utils/notification'
import classes from './TaskList.module.css'

/** Leaves the rest of the dashboard in sight. */
const SHORT_LENGTH = 5

/** What the user has to do next, the most important first. */
const TaskList = () => {
  const [tasks, setTasks] = useState<ITask[]>()
  const [showsAll, setShowsAll] = useState(false)
  const list = useRef<HTMLUListElement>(null)

  useEffect(
    () =>
      doRequest<ITask[]>(
        '/v2/dashboard/tasks',
        { method: 'GET', requiresAuth: true },
        (response) => {
          if (!response.ok) {
            showSimpleError(getApiResponseErrorMessage(response))
          }
          setTasks(response.ok ? response.data : [])
        },
      ),
    [],
  )

  useEffect(() => {
    if (showsAll) {
      list.current?.children[SHORT_LENGTH]?.querySelector('a')?.focus()
    }
  }, [showsAll])

  if (!tasks) {
    return <Skeleton height='10rem' />
  }
  if (tasks.length === 0) {
    return null
  }

  return (
    <Section title='Waiting for you' flush>
      <ul ref={list} className={classes.list}>
        {(showsAll ? tasks : tasks.slice(0, SHORT_LENGTH)).map((task, index) => (
          // The same task can be there twice, and the list is loaded only once
          // eslint-disable-next-line react/no-array-index-key
          <li key={index} className={classes.task}>
            <div className={classes.text}>
              <div className={classes.title}>{task.title}</div>
              {task.subtitle && <div className={classes.subtitle}>{task.subtitle}</div>}
            </div>
            <TaskLink task={task} main={index === 0} />
          </li>
        ))}
      </ul>
      {!showsAll && tasks.length > SHORT_LENGTH && (
        <div className={classes.more}>
          <Button variant='text' size='small' onClick={() => setShowsAll(true)}>
            Show all {tasks.length} tasks
          </Button>
        </div>
      )}
    </Section>
  )
}

const TaskLink = ({ task, main }: { task: ITask; main: boolean }) => {
  const attributes = buttonAttributes({ size: 'small', variant: main ? undefined : 'outlined' })

  return task.link.startsWith('http') ? (
    <a href={task.link} target='_blank' rel='noreferrer' {...attributes}>
      {task.actionLabel}
    </a>
  ) : (
    <Link to={task.link} {...attributes}>
      {task.actionLabel}
    </Link>
  )
}

export default TaskList
