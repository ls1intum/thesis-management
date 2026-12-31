import { useEffect, useState } from 'react'
import flowchart from '@/app/pages/AboutPage/flowchart.svg'
import { usePageTitle } from '@/core/hooks/theme'
import { doRequest } from '@/core/requests/request'
import { PageHeader } from '@/core/ui/PageHeader'
import { Prose } from '@/core/ui/Prose'
import { Stack } from '@/core/ui/Stack'
import classes from './AboutPage.module.css'

const SUPPORT_ADDRESS = 'thesis-management-support.aet@xcit.tum.de'

/** Builds outside of a git checkout have no git information. */
interface IActuatorInfo {
  git?: {
    branch?: string
    commit?: {
      id?: string
    }
  }
}

const CONTRIBUTORS = [
  { name: 'Fabian Emilius', account: 'fabian-emilius' },
  { name: 'Valeryia Andraichuk', account: 'airelawaleria' },
  { name: 'Marc Fett', account: 'marc-fett' },
  { name: 'Ramona Eckert', account: 'rampecke' },
]

const AboutPage = () => {
  usePageTitle('About')

  const [info, setInfo] = useState<IActuatorInfo>()

  useEffect(() => {
    setInfo(undefined)

    return doRequest<IActuatorInfo>(
      '/actuator/info',
      {
        method: 'GET',
        requiresAuth: false,
      },
      (response) => {
        if (response.ok) {
          setInfo(response.data)
        }
      },
    )
  }, [])

  return (
    <Stack gap='md'>
      <PageHeader title='Thesis Management' />
      <Prose>
        <p>
          Thesis Management addresses inefficient manual thesis management processes at large
          universities through a web-based platform. The system digitizes the entire lifecycle from
          student applications to final grading and supports multiple research groups within an
          institution. The platform serves three stakeholders: examiners (professors), supervisors
          (doctoral candidates), and students.
        </p>

        <h2>Help</h2>
        <p>
          If you need help or want to use the system in your research group, write to{' '}
          <a href={`mailto:${SUPPORT_ADDRESS}`}>{SUPPORT_ADDRESS}</a>.
        </p>

        <h2>Features</h2>
        <ul>
          <li>
            A structured application system allowing students to apply directly for specific thesis
            topics
          </li>
          <li>Centralized document management for proposals, theses, and presentations</li>
          <li>Built-in feedback mechanisms for proposal and thesis review</li>
          <li>A Gantt chart overview showing timelines and progress across multiple theses</li>
          <li>
            Role-based access control with specific permissions for students, supervisors, and
            examiners
          </li>
          <li>Automated notifications for important milestones and updates</li>
          <li>
            Multi-research-group support, allowing different research groups to manage their topics,
            users, and data independently
          </li>
          <li>
            Customizable email templates, which enable group-specific communication for key events
            in multiple languages
          </li>
        </ul>

        <h2>From topic to grade</h2>
        <p>
          The flowchart shows the steps of a thesis, from the choice of a topic and the application
          to the final grade, and who takes them: students, supervisors, or examiners.
        </p>
        <img
          className={classes.flowchart}
          src={flowchart}
          width={662}
          height={1671}
          alt='Flowchart of the steps of a thesis from the choice of a topic to the final grade'
        />

        <h2>Project managers</h2>
        <ul>
          <li>
            <a href='https://ase.cit.tum.de/people/krusche/' target='_blank' rel='noreferrer'>
              Stephan Krusche
            </a>
          </li>
        </ul>

        <h2>Contributors</h2>
        <ul>
          {CONTRIBUTORS.map(({ name, account }) => (
            <li key={account}>
              <a href={`https://github.com/${account}`} target='_blank' rel='noreferrer'>
                {name}
              </a>
            </li>
          ))}
        </ul>

        <h2>Git information</h2>
        <ul>
          <li>
            Branch: <strong>{info?.git?.branch ?? 'unknown'}</strong>
          </li>
          <li>
            Commit: <strong>{info?.git?.commit?.id ?? 'unknown'}</strong>
          </li>
        </ul>
      </Prose>
    </Stack>
  )
}

export default AboutPage
