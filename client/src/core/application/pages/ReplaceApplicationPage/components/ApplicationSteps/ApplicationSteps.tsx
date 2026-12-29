import type { ReactNode, RefObject } from 'react'
import { useEffect, useRef, useState } from 'react'
import { Button, EmptyState, buttonAttributes } from '@tumaet/ui-react'
import { Link, useLocation, useNavigate } from 'react-router'
import type { IApplication } from '@/core/application/requests/responses/application'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { useTopic } from '@/core/hooks/fetcher'
import { CHECK_FIRST } from '@/core/topic/checkFirst'
import { TopicState } from '@/core/topic/requests/responses/topic'
import { Loading } from '@/core/ui/Loading'
import { PageHeader } from '@/core/ui/PageHeader'
import { Stack } from '@/core/ui/Stack'
import { Steps } from '@/core/ui/Steps'
import UserInformationForm from '@/core/user/components/UserInformationForm/UserInformationForm'
import MotivationStep from '../MotivationStep/MotivationStep'
import SelectTopicStep from '../SelectTopicStep/SelectTopicStep'
import classes from './ApplicationSteps.module.css'

type StepKey = 'topic' | 'information' | 'application' | 'done'

const TITLES = {
  topic: 'Topic',
  information: 'Your information',
  application: 'Your application',
}

interface IApplicationStepsProps {
  /** Topic from the address. */
  topicId?: string | undefined
  /** A submitted application that is edited. */
  application?: IApplication
}

/** Everything a student does to apply, one step after the other. */
export const ApplicationSteps = ({ topicId, application }: IApplicationStepsProps) => {
  const navigate = useNavigate()
  const topic = useTopic(topicId)

  const [suggestsTopic, setSuggestsTopic] = useState(false)
  const [progress, setProgress] = useState<Exclude<StepKey, 'topic'>>('information')

  const hasTopic = Boolean(topicId ?? application) || suggestsTopic
  const step: StepKey = hasTopic ? progress : 'topic'

  // Whoever chooses "Submit application" in the menu again after an application was sent wants to send another one
  const { key: visit } = useLocation()
  const [knownVisit, setKnownVisit] = useState(visit)
  if (visit !== knownVisit) {
    setKnownVisit(visit)
    if (progress === 'done') {
      setSuggestsTopic(false)
      setProgress('information')
    }
  }

  // Another topic starts from the beginning, also after an application was submitted
  if (!hasTopic && progress !== 'information') {
    setProgress('information')
  }

  let view: StepKey | 'loading' | 'unavailable' = step
  if (topicId && step !== 'done') {
    if (topic === undefined) {
      view = 'loading'
    } else if (!topic || topic.state !== TopicState.OPEN) {
      view = 'unavailable'
    }
  }

  // Tells people who cannot see the page that there is something else now. A page that was just opened keeps the focus.
  const heading = useRef<HTMLHeadingElement>(null)
  const knownView = useRef<string>(step)
  useEffect(() => {
    if (heading.current && knownView.current !== view) {
      knownView.current = view
      heading.current.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
  }, [view])

  const keys: Array<keyof typeof TITLES> = application
    ? ['information', 'application']
    : ['topic', 'information', 'application']

  const goBackTo = (key: keyof typeof TITLES) => {
    if (key === 'topic') {
      setSuggestsTopic(false)
      void navigate('/submit-application', { replace: true })
    } else {
      setProgress(key)
    }
  }

  return (
    <Stack gap='md'>
      <PageHeader title={application ? 'Edit application' : 'Submit application'} />
      <Steps
        steps={keys.map((key) => TITLES[key])}
        current={step === 'done' ? keys.length : keys.indexOf(step)}
        {...(step !== 'done' && { onSelect: (index: number) => goBackTo(keys[index]) })}
      />
      {view === 'loading' && <Loading>Loading the topic</Loading>}
      {view === 'unavailable' && (
        <EmptyState
          title={topic ? 'This topic is not accepting applications' : 'This topic does not exist'}
          description={
            topic && topic.state === TopicState.PAUSED
              ? 'Applications are paused at the moment.'
              : 'It may have been closed in the meantime.'
          }
          actions={
            <Link to='/submit-application' {...buttonAttributes({ variant: 'outlined' })}>
              Choose another topic
            </Link>
          }
        />
      )}
      {view === 'topic' && (
        <Step
          active
          heading={heading}
          title='Choose a topic'
          description={CHECK_FIRST}
          actions={
            GLOBAL_CONFIG.allow_suggested_topics && (
              <Button variant='outlined' onClick={() => setSuggestsTopic(true)}>
                Suggest your own topic
              </Button>
            )
          }
        >
          <SelectTopicStep />
        </Step>
      )}
      {step !== 'done' && (
        <>
          <Step
            active={view === 'information'}
            heading={heading}
            title={TITLES.information}
            description='The research group sees this together with your application. It is saved in your profile.'
          >
            <UserInformationForm
              requireCompletion
              submitLabel='Save and continue'
              onComplete={() => setProgress('application')}
            />
          </Step>
          <Step active={view === 'application'} heading={heading} title={TITLES.application}>
            <MotivationStep
              // `false` if the topic could not be loaded
              // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
              topic={topic || undefined}
              application={application}
              // This step can only be reached by accepting the privacy notice in the one before
              consentToPrivacyPolicy
              onComplete={() => setProgress('done')}
            />
          </Step>
        </>
      )}
      {view === 'done' && (
        <Step
          active
          heading={heading}
          title={application ? 'Application updated' : 'Application submitted'}
          description='The research group contacts you as soon as it has reviewed your application.'
        >
          <Link to='/dashboard' {...buttonAttributes({ variant: 'outlined' })}>
            Go to the dashboard
          </Link>
        </Step>
      )}
    </Stack>
  )
}

interface IStepProps {
  active: boolean
  /** Gets the heading of the active step. */
  heading: RefObject<HTMLHeadingElement | null>
  title: string
  description?: string
  actions?: ReactNode
  children: ReactNode
}

/** Stays in the page once it was active, so going back shows what was entered. */
const Step = (props: IStepProps) => {
  const { active, heading, title, description, actions, children } = props

  const [visited, setVisited] = useState(active)
  if (active && !visited) {
    setVisited(true)
  }

  return (
    visited && (
      <div hidden={!active}>
        <Stack gap='md'>
          <div className={classes.header}>
            <div>
              <h2 ref={active ? heading : undefined} tabIndex={-1}>
                {title}
              </h2>
              {description && <p>{description}</p>}
            </div>
            {actions}
          </div>
          {children}
        </Stack>
      </div>
    )
  )
}
