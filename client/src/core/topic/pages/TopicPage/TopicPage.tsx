import { useState } from 'react'
import { usePageTitle } from '@/core/hooks/theme'
import { Link, useNavigate, useParams } from 'react-router'
import { useApplicationLimit, useTopic } from '@/core/hooks/fetcher'
import NotFound from '@/core/components/NotFound/NotFound'
import PageLoader from '@/core/components/PageLoader/PageLoader'
import { Button, Divider, Grid, Stack, Text, Title } from '@mantine/core'
import { useHasGroupAccess, useManagementAccess, useUser } from '@/core/hooks/authentication'
import ApplicationsProvider from '@/core/application/providers/ApplicationsProvider/ApplicationsProvider'
import ApplicationsTable from '@/core/application/components/ApplicationsTable/ApplicationsTable'
import { NotePencil } from '@phosphor-icons/react'
import TopicAdittionalInformationCard from '@/core/topic/pages/TopicPage/components/TopicAdittionalInformationCard'
import TopicInformationCard from '@/core/topic/pages/TopicPage/components/TopicInformationCard'
import type { ITopic } from '@/core/topic/requests/responses/topic'
import { TopicState } from '@/core/topic/requests/responses/topic'
import ApplicationLimitInfo from '@/core/application/components/ApplicationLimitInfo/ApplicationLimitInfo'
import { isApplicationLimitReached } from '@/core/application/requests/responses/applicationLimit'
import PauseTopicApplicationsButton from '@/core/topic/components/PauseTopicApplicationsButton/PauseTopicApplicationsButton'
import { formatDate } from '@/core/utils/format'

const TopicPage = () => {
  const { topicId } = useParams<{ topicId: string }>()

  const navigate = useNavigate()
  const managementAccess = useManagementAccess()
  const adminAccess = useHasGroupAccess('admin')

  const fetchedTopic = useTopic(topicId)
  // Holds the topic returned after pausing or resuming applications, so the page shows the new state
  const [updatedTopic, setUpdatedTopic] = useState<ITopic>()
  const topic = updatedTopic && updatedTopic.topicId === topicId ? updatedTopic : fetchedTopic
  const applicationLimit = useApplicationLimit(
    topic && topic.state === TopicState.OPEN && !managementAccess
      ? topic.researchGroup.id
      : undefined,
  )

  usePageTitle(topic ? topic.title : 'Topic')

  const user = useUser()

  if (topic === false) {
    return <NotFound />
  }

  if (!topic) {
    return <PageLoader />
  }

  const checkIfUserIsExaminerOrSupervisor = () => {
    if (!user) return false
    const userId = user.userId
    const isExaminer = (topic.examiners ?? []).some((examiner) => examiner.userId === userId)
    const isSupervisor = (topic.supervisors ?? []).some(
      (supervisor) => supervisor.userId === userId,
    )
    return isExaminer || isSupervisor
  }

  const canApply = topic.state === TopicState.OPEN
  const limitReached = isApplicationLimitReached(applicationLimit)

  // Same access as closing the topic: staff of the topic's research group, or admins
  const canManageTopic =
    managementAccess && (adminAccess || topic.researchGroup.id === user?.researchGroupId)
  const applicationsPausable = topic.state === TopicState.OPEN || topic.state === TopicState.PAUSED

  return (
    <Stack gap={'2rem'}>
      <Stack gap={'1rem'}>
        <Title>{topic.title}</Title>
        {!managementAccess && !checkIfUserIsExaminerOrSupervisor() && (
          <Stack gap='xs' mr='auto'>
            {canApply && !limitReached ? (
              <Button
                component={Link}
                to={`/submit-application/${topic.topicId}`}
                leftSection={<NotePencil size={24} />}
                size='md'
              >
                Apply Now
              </Button>
            ) : (
              <Button leftSection={<NotePencil size={24} />} size='md' disabled>
                Apply Now
              </Button>
            )}
            {!canApply && (
              <Text size='sm' c='dimmed'>
                {topic.state === TopicState.PAUSED
                  ? 'This topic is currently not accepting new applications.'
                  : 'Applications are not open for this topic.'}
              </Text>
            )}
            {canApply && <ApplicationLimitInfo limit={applicationLimit} />}
          </Stack>
        )}
        {canManageTopic && applicationsPausable && (
          <Stack gap='xs' mr='auto'>
            <PauseTopicApplicationsButton topic={topic} onChange={setUpdatedTopic} />
            {topic.state === TopicState.PAUSED && (
              <Text size='sm' c='dimmed'>
                {topic.applicationsResumeAt
                  ? `Applications are paused and resume on ${formatDate(topic.applicationsResumeAt)}.`
                  : 'Applications are paused until they are resumed.'}
              </Text>
            )}
          </Stack>
        )}
      </Stack>

      <Grid>
        <Grid.Col span={{ base: 12, md: 9 }} order={{ base: 2, md: 1 }}>
          <Stack gap={'1.5rem'}>
            <TopicInformationCard
              title='Problem Statement'
              content={topic.problemStatement ?? ''}
            />
            {topic.requirements && (
              <TopicInformationCard title='Requirements' content={topic.requirements} />
            )}
            {topic.goals && <TopicInformationCard title='Goals' content={topic.goals} />}
            {topic.references && (
              <TopicInformationCard title='References' content={topic.references} />
            )}
          </Stack>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 3 }} order={{ base: 1, md: 2 }}>
          <TopicAdittionalInformationCard topic={topic} />
        </Grid.Col>
      </Grid>
      {managementAccess && (user ? topic.researchGroup.name === user.researchGroupName : false) && (
        <Stack>
          <Divider />
          <ApplicationsProvider
            fetchAll={true}
            limit={10}
            defaultTopics={[topic.topicId]}
            defaultIncludeSuggestedTopics={false}
          >
            <ApplicationsTable
              columns={['state', 'thesis_type', 'user', 'created_at']}
              onApplicationClick={(application) =>
                navigate(`/applications/${application.applicationId}`)
              }
            />
          </ApplicationsProvider>
        </Stack>
      )}
    </Stack>
  )
}

export default TopicPage
