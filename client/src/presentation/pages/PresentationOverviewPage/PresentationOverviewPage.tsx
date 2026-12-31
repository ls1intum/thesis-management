import { useEffect, useState } from 'react'
import { CalendarXIcon } from '@phosphor-icons/react'
import { EmptyState, Tab, TabIndicator, TabList, TabPanel, Tabs } from '@tumaet/ui-react'
import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { useAuthenticationContext } from '@/core/hooks/authentication'
import { hasPresentations } from '@/core/hooks/group-features'
import { useIsSmallerBreakpoint, usePageTitle } from '@/core/hooks/theme'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import { Disclosure } from '@/core/ui/Disclosure'
import { Loading } from '@/core/ui/Loading'
import { LoadingFailed } from '@/core/ui/LoadingFailed'
import { MonthCalendar } from '@/core/ui/MonthCalendar'
import { PageHeader } from '@/core/ui/PageHeader'
import { SearchSelectField } from '@/core/ui/SearchSelectField'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { formatWeekday } from '@/core/utils/date'
import { formatDate, pluralize } from '@/core/utils/format'
import { showSimpleError } from '@/core/utils/notification'
import { PresentationItem } from '@/presentation/components/PresentationList/PresentationItem'
import { PresentationList } from '@/presentation/components/PresentationList/PresentationList'
import { groupByDay } from '@/presentation/utils/presentation'
import type { IPublishedPresentation } from '@/thesis/requests/responses/thesis'
import classes from './PresentationOverviewPage.module.css'

/** Up to this number, all research groups are visible as tabs. */
const MAX_TABS = 5

const idOf = (day: string) => `presentations-${day}`

const showDay = (day: string) => {
  const section = document.getElementById(idOf(day))
  const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  section?.scrollIntoView({ behavior: isCalm ? 'auto' : 'smooth', block: 'start' })
  // Whoever uses the keyboard goes on with the presentations of the day
  section?.querySelector('a')?.focus({ preventScroll: true })
}

/** Public presentations from today on, with a calendar to get to a day. */
const PresentationOverviewPage = () => {
  usePageTitle('Presentations')

  const { researchGroups: allGroups } = useAuthenticationContext()
  const researchGroups = allGroups.filter(hasPresentations)
  const isSmaller = useIsSmallerBreakpoint('md')

  // The first group is shown until the user chooses another one, or `null` for all of them
  const [chosenGroupId, setChosenGroupId] = useState<string | null>()
  const group =
    chosenGroupId === undefined
      ? researchGroups.at(0)
      : researchGroups.find(({ id }) => id === chosenGroupId)
  const groupId = group?.id

  const [version, setVersion] = useState(0)
  const [result, setResult] = useState<{
    groupId: string | undefined
    /** Missing if they could not be loaded. */
    presentations?: IPublishedPresentation[]
  }>()

  useEffect(
    () =>
      doRequest<PaginationResponse<IPublishedPresentation>>(
        '/v2/published-presentations',
        {
          method: 'GET',
          requiresAuth: true,
          params: { includeDrafts: true, ...(groupId ? { researchGroupId: groupId } : {}) },
        },
        (res) => {
          if (res.ok) {
            setResult({ groupId, presentations: res.data.content ?? [] })
          } else {
            // What is already shown for the group stays
            setResult((prev) => (prev && prev.groupId === groupId ? prev : { groupId }))
            showSimpleError(getApiResponseErrorMessage(res))
          }
        },
      ),
    [groupId, version],
  )

  // Until the answer is there, the result still belongs to the previous group
  const current = result?.groupId === groupId ? result : undefined
  const days = current?.presentations && groupByDay(current.presentations)

  const calendarUrl =
    group && `${GLOBAL_CONFIG.server_host}/api/v2/calendar/presentations/${group.abbreviation}`

  const calendar = (
    <Stack>
      <MonthCalendar
        label='Days with presentations'
        dayProps={(date) => {
          const count = days?.get(formatDate(date))?.length ?? 0
          return count > 0
            ? { marked: true, description: `${count} ${pluralize('presentation', count)}` }
            : { disabled: true }
        }}
        onSelect={(date) => showDay(formatDate(date))}
      />
      {calendarUrl && (
        <div>
          <LabeledItem label='Calendar address' value={calendarUrl} copyText={calendarUrl} />
          <p className={classes.hint}>
            Subscribe to this address in your calendar app to see the presentations there.
          </p>
        </div>
      )}
    </Stack>
  )

  const content = (
    <div className={classes.columns}>
      {isSmaller ? (
        <Disclosure title='Calendar'>{calendar}</Disclosure>
      ) : (
        <aside aria-label='Calendar' className={classes.calendar}>
          {calendar}
        </aside>
      )}
      {!current ? (
        <Loading>Loading presentations</Loading>
      ) : !days ? (
        <LoadingFailed
          title='The presentations could not be loaded'
          onRetry={() => {
            setResult(undefined)
            setVersion((prev) => prev + 1)
          }}
        />
      ) : days.size === 0 ? (
        <EmptyState
          variant='plain'
          icon={<CalendarXIcon />}
          title='No presentations planned'
          description='Public presentations appear here as soon as there is a draft.'
        />
      ) : (
        <Stack>
          {[...days].map(([day, presentations]) => {
            const title = `${formatWeekday(new Date(presentations[0].scheduledAt))}, ${day}`
            return (
              <div key={day} id={idOf(day)} className={classes.day}>
                <Section title={title} flush>
                  <PresentationList label={title}>
                    {presentations.map((presentation) => (
                      <PresentationItem
                        key={presentation.presentationId}
                        presentation={presentation}
                        thesis={presentation.thesis}
                        showThesis
                        onChange={() => setVersion((prev) => prev + 1)}
                      />
                    ))}
                  </PresentationList>
                </Section>
              </div>
            )
          })}
        </Stack>
      )}
    </div>
  )

  return (
    <Stack className='tumaet-ui-root'>
      <PageHeader title='Presentations' />
      {researchGroups.length > MAX_TABS && (
        <div className={classes.groupField}>
          <SearchSelectField
            label='Research group'
            placeholder='All research groups'
            options={researchGroups.map(({ id, name }) => ({ value: id, label: name }))}
            value={groupId ?? null}
            onChange={setChosenGroupId}
          />
        </div>
      )}
      {groupId && researchGroups.length > 1 && researchGroups.length <= MAX_TABS ? (
        <Tabs value={groupId} onValueChange={(id) => setChosenGroupId(String(id))}>
          <TabList aria-label='Research groups'>
            {researchGroups.map(({ id, name }) => (
              <Tab key={id} value={id}>
                {name}
              </Tab>
            ))}
            <TabIndicator />
          </TabList>
          <TabPanel value={groupId} className={classes.panel}>
            {content}
          </TabPanel>
        </Tabs>
      ) : (
        content
      )}
    </Stack>
  )
}

export default PresentationOverviewPage
