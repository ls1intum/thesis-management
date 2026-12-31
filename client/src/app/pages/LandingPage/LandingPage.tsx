import type { ReactNode } from 'react'
import { useEffect, useMemo, useState } from 'react'
import { InfoIcon } from '@phosphor-icons/react'
import { Message } from '@tumaet/ui-react'
import { Link, useParams, useSearchParams } from 'react-router'
import PublishedTheses from '@/app/pages/LandingPage/components/PublishedTheses/PublishedTheses'
import { GLOBAL_CONFIG } from '@/core/config/global'
import {
  getLogoUrl,
  ResearchGroupLogo,
} from '@/core/group/components/ResearchGroupLogo/ResearchGroupLogo'
import type { IResearchGroup } from '@/core/group/requests/responses/researchGroup'
import { useResearchGroups } from '@/core/hooks/fetcher'
import { useLocalStorage } from '@/core/hooks/local-storage'
import { useIsSmallerBreakpoint, usePageTitle } from '@/core/hooks/theme'
import { doRequest } from '@/core/requests/request'
import { CHECK_FIRST } from '@/core/topic/checkFirst'
import { TopicCards } from '@/core/topic/components/TopicCards/TopicCards'
import { TopicSearch } from '@/core/topic/components/TopicSearch/TopicSearch'
import type { TopicView } from '@/core/topic/hooks/useTopicSearch'
import { useTopicSearch } from '@/core/topic/hooks/useTopicSearch'
import TopicsProvider from '@/core/topic/providers/TopicsProvider/TopicsProvider'
import type { CardLayout } from '@/core/ui/CardList'
import { Loading } from '@/core/ui/Loading'
import { PageHeader } from '@/core/ui/PageHeader'
import { Segments } from '@/core/ui/Segments'
import { Stack } from '@/core/ui/Stack'
import { showSimpleError } from '@/core/utils/notification'
import classes from './LandingPage.module.css'

const PAGE_SIZE = 12

const VIEWS = Object.entries(GLOBAL_CONFIG.topic_views_options).map(([value, label]) => ({
  value: value as TopicView,
  label,
}))

const LAYOUTS: { value: CardLayout; label: string }[] = [
  { value: 'grid', label: 'Grid' },
  { value: 'list', label: 'List' },
]

const LandingPage = () => {
  usePageTitle('Find a thesis topic')

  const { researchGroupAbbreviation, supervisorName } = useParams<{
    researchGroupAbbreviation: string
    supervisorName: string
  }>()
  const [params] = useSearchParams()
  const supervisor = supervisorName ?? params.get('supervisor') ?? undefined

  const search = useTopicSearch()
  const researchGroups = useResearchGroups()
  const group = researchGroups?.find(
    (x) => x.abbreviation.toLowerCase() === researchGroupAbbreviation?.toLowerCase(),
  )

  const [storedLayout, setLayout] = useLocalStorage('landing_page_layout')
  const layout = storedLayout === 'list' ? 'list' : 'grid'
  // On phones there is one card per row in any case
  const hasLayouts = !useIsSmallerBreakpoint('sm')

  const isUnknownGroup = Boolean(researchGroupAbbreviation && researchGroups && !group)
  useEffect(() => {
    if (isUnknownGroup) {
      showSimpleError(
        `There is no research group "${researchGroupAbbreviation}". You see the topics of all groups.`,
      )
    }
  }, [isUnknownGroup, researchGroupAbbreviation])

  const groupId = group?.id
  const filters = useMemo(
    () => ({
      ...search.filters,
      ...(groupId && { researchGroupIds: [groupId] }),
      supervisorName: supervisor,
    }),
    [search.filters, groupId, supervisor],
  )

  return (
    <Stack gap='md'>
      <Introduction groupId={groupId} supervisor={supervisor} />
      <Message severity='info' icon={<InfoIcon />}>
        {CHECK_FIRST}
      </Message>
      <TopicSearch search={search} researchGroups={researchGroups} withGroupFilter={!group}>
        <div className={classes.switches}>
          {VIEWS.length > 1 && (
            <Segments
              label='What to show'
              options={VIEWS}
              value={search.view}
              onChange={search.setView}
            />
          )}
          {hasLayouts && (
            <Segments
              label='Layout'
              className={classes.layout}
              options={LAYOUTS}
              value={layout}
              onChange={setLayout}
            />
          )}
        </div>
      </TopicSearch>
      {researchGroupAbbreviation && !researchGroups ? (
        <Loading>Loading topics</Loading>
      ) : search.view === 'PUBLISHED' ? (
        <PublishedTheses {...filters} limit={PAGE_SIZE} layout={layout} isGroupFixed={!!group} />
      ) : (
        <TopicsProvider limit={PAGE_SIZE} researchSpecific={false} initialFilters={filters}>
          <TopicCards layout={layout} isGroupFixed={!!group} />
        </TopicsProvider>
      )}
    </Stack>
  )
}

interface IIntroductionProps {
  groupId: string | undefined
  supervisor: string | undefined
}

/** Says whose topics the page shows. */
const Introduction = ({ groupId, supervisor }: IIntroductionProps) => {
  const [group, setGroup] = useState<IResearchGroup>()

  useEffect(() => {
    setGroup(undefined)
    if (groupId) {
      return doRequest<IResearchGroup>(
        `/v2/research-groups/${groupId}`,
        { method: 'GET', requiresAuth: false },
        // The page works without the description, so a failed request needs no message
        (response) => response.ok && setGroup(response.data),
      )
    }
  }, [groupId])

  if (supervisor) {
    return <PageHeader title={`Topics supervised by ${supervisor}`} />
  }

  if (group) {
    return (
      <PageHeader
        title={group.name}
        image={<ResearchGroupLogo src={getLogoUrl(group)} />}
        meta={group.description}
      />
    )
  }

  const choice: ReactNode = GLOBAL_CONFIG.allow_suggested_topics ? (
    <>
      Pick an open topic or <Link to='/submit-application'>suggest your own</Link>.
    </>
  ) : (
    'Pick an open topic.'
  )

  return <PageHeader title='Find a thesis topic' meta={choice} />
}

export default LandingPage
