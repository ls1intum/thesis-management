import { useState } from 'react'
import { Tag, buttonAttributes } from '@tumaet/ui-react'
import { Link, useParams } from 'react-router'
import ApplicationLimitInfo from '@/core/application/components/ApplicationLimitInfo/ApplicationLimitInfo'
import ApplicationsTable from '@/core/application/components/ApplicationsTable/ApplicationsTable'
import ApplicationsProvider from '@/core/application/providers/ApplicationsProvider/ApplicationsProvider'
import { isApplicationLimitReached } from '@/core/application/requests/responses/applicationLimit'
import NotFound from '@/core/components/NotFound/NotFound'
import PageLoader from '@/core/components/PageLoader/PageLoader'
import { useHasGroupAccess, useManagementAccess, useUser } from '@/core/hooks/authentication'
import { useApplicationLimit, useTopic } from '@/core/hooks/fetcher'
import { usePageTitle } from '@/core/hooks/theme'
import PauseTopicApplicationsButton from '@/core/topic/components/PauseTopicApplicationsButton/PauseTopicApplicationsButton'
import type { ITopic } from '@/core/topic/requests/responses/topic'
import { TopicState } from '@/core/topic/requests/responses/topic'
import { PageHeader } from '@/core/ui/PageHeader'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { RichText } from '@/core/ui/rich-text/RichText'
import { formatDate, formatTopicState } from '@/core/utils/format'
import { TopicDetails } from './components/TopicDetails'
import classes from './TopicPage.module.css'

const TopicPage = () => {
  const { topicId } = useParams<{ topicId: string }>()

  const user = useUser()
  const managementAccess = useManagementAccess()
  const adminAccess = useHasGroupAccess('admin')

  const fetchedTopic = useTopic(topicId)
  // Holds the topic returned after pausing or resuming applications, so the page shows the new state
  const [updatedTopic, setUpdatedTopic] = useState<ITopic>()
  const topic = updatedTopic && updatedTopic.topicId === topicId ? updatedTopic : fetchedTopic

  const isOpen = topic ? topic.state === TopicState.OPEN : false
  const applicationLimit = useApplicationLimit(
    topic && isOpen && !managementAccess ? topic.researchGroup.id : undefined,
  )

  usePageTitle(topic ? topic.title : 'Topic')

  if (topic === false) {
    return <NotFound />
  }

  if (!topic) {
    return <PageLoader />
  }

  const isResponsible = [...(topic.examiners ?? []), ...(topic.supervisors ?? [])].some(
    ({ userId }) => userId === user?.userId,
  )
  const isApplicant = !managementAccess && !isResponsible
  const canApply = isApplicant && isOpen && !isApplicationLimitReached(applicationLimit)

  // Same access as closing the topic: staff of the topic's research group, or admins
  const isOwnGroup = managementAccess && topic.researchGroup.id === user?.researchGroupId
  const canManage = managementAccess && (adminAccess || isOwnGroup)
  const isPaused = topic.state === TopicState.PAUSED

  return (
    <Stack gap='md'>
      <PageHeader
        title={topic.title}
        meta={!isOpen && <Tag size='sm'>{formatTopicState(topic.state)}</Tag>}
        actions={
          <>
            {canApply && (
              <Link to={`/submit-application/${topic.topicId}`} {...buttonAttributes()}>
                Apply
              </Link>
            )}
            {canManage && (isOpen || isPaused) && (
              <PauseTopicApplicationsButton topic={topic} onChange={setUpdatedTopic} />
            )}
          </>
        }
      />
      {isApplicant && isOpen && <ApplicationLimitInfo limit={applicationLimit} />}
      {isApplicant && !isOpen && (
        <p className={classes.note}>
          {isPaused
            ? 'This topic is not accepting new applications at the moment.'
            : 'Applications are not open for this topic.'}
        </p>
      )}
      {canManage && isPaused && (
        <p className={classes.note}>
          {topic.applicationsResumeAt
            ? `Applications are paused and resume on ${formatDate(topic.applicationsResumeAt)}.`
            : 'Applications are paused until they are resumed.'}
        </p>
      )}
      <div className={classes.columns}>
        <div className={classes.details}>
          <TopicDetails topic={topic} />
        </div>
        <Stack gap='md'>
          <TextSection title='Problem statement' text={topic.problemStatement} />
          <TextSection title='Requirements' text={topic.requirements} />
          <TextSection title='Goals' text={topic.goals} />
          <TextSection title='References' text={topic.references} />
        </Stack>
      </div>
      {isOwnGroup && (
        <Section title='Applications' flush>
          <ApplicationsProvider
            fetchAll={true}
            limit={10}
            defaultTopics={[topic.topicId]}
            defaultIncludeSuggestedTopics={false}
          >
            <ApplicationsTable
              columns={['student', 'state', 'type', 'created']}
              linkTo={({ applicationId }) => `/applications/${applicationId}`}
            />
          </ApplicationsProvider>
        </Section>
      )}
    </Stack>
  )
}

const TextSection = ({ title, text }: { title: string; text: string | undefined }) =>
  text && (
    <Section title={title}>
      <RichText value={text} />
    </Section>
  )

export default TopicPage
