import { useEffect, useRef, useState } from 'react'
import { CalendarXIcon } from '@phosphor-icons/react'
import { Button, EmptyState, Tab, TabIndicator, TabList, TabPanel, Tabs } from '@tumaet/ui-react'
import { useNavigate, useSearchParams } from 'react-router'
import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { useAuthenticationContext } from '@/core/hooks/authentication'
import { hasPresentations } from '@/core/hooks/group-features'
import { useIsSmallerBreakpoint, usePageTitle } from '@/core/hooks/theme'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import { Disclosure } from '@/core/ui/Disclosure'
import { ListPaginator } from '@/core/ui/ListPaginator'
import { Loading } from '@/core/ui/Loading'
import { LoadingFailed } from '@/core/ui/LoadingFailed'
import { MonthCalendar } from '@/core/ui/MonthCalendar'
import { PageHeader } from '@/core/ui/PageHeader'
import { SearchSelectField } from '@/core/ui/SearchSelectField'
import { Section } from '@/core/ui/Section'
import { Segments } from '@/core/ui/Segments'
import { Stack } from '@/core/ui/Stack'
import { formatWeekday } from '@/core/utils/date'
import { formatDate, pluralize } from '@/core/utils/format'
import { showSimpleError } from '@/core/utils/notification'
import { CreatePresentationModal } from '@/presentation/components/CreatePresentationModal/CreatePresentationModal'
import { PresentationItem } from '@/presentation/components/PresentationList/PresentationItem'
import { PresentationList } from '@/presentation/components/PresentationList/PresentationList'
import type { IPresentationValues } from '@/presentation/components/ReplacePresentationModal/PresentationForm'
import { useThesesForPresentation } from '@/presentation/hooks/useThesesForPresentation'
import { groupByDay } from '@/presentation/utils/presentation'
import type { IPublishedPresentation, IThesis } from '@/thesis/requests/responses/thesis'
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

const PAGE_SIZE = 50

const PERIODS = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'past', label: 'Past' },
] as const

/** Public presentations from today on or before today, with a calendar to get to a day. */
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

  // Part of the address, so that the browser gets back to the past ones after one was opened
  const [searchParams, setSearchParams] = useSearchParams()
  const isPast = searchParams.get('period') === 'past'

  // The pages belong to a list: another group or period starts with its first page
  const list = `${groupId ?? ''} ${isPast ? 'past' : 'upcoming'}`
  const [chosenPage, setChosenPage] = useState({ list, page: 0 })
  const page = chosenPage.list === list ? chosenPage.page : 0
  const request = `${list} ${page}`

  const navigate = useNavigate()
  // A new draft that the list of its group should contain after it is loaded again
  const newDraft = useRef<{ thesisId: string; groupId: string; time: number }>(undefined)

  const [version, setVersion] = useState(0)
  const [result, setResult] = useState<{
    request: string
    /** Missing if they could not be loaded. */
    presentations?: IPublishedPresentation[]
    total?: number
  }>()

  useEffect(
    () =>
      doRequest<PaginationResponse<IPublishedPresentation>>(
        '/v2/published-presentations',
        {
          method: 'GET',
          requiresAuth: true,
          params: {
            // A draft from the past never took place
            ...(isPast ? { past: true, sortOrder: 'desc' } : { includeDrafts: true }),
            ...(groupId ? { researchGroupId: groupId } : {}),
            page,
            limit: PAGE_SIZE,
          },
        },
        (res) => {
          const isListOfDraft = !isPast && (!groupId || groupId === newDraft.current?.groupId)
          const draft = isListOfDraft ? newDraft.current : undefined
          if (draft) {
            newDraft.current = undefined
          }

          if (res.ok) {
            const isListed = (res.data.content ?? []).some(
              ({ thesis, scheduledAt }) =>
                thesis.thesisId === draft?.thesisId &&
                new Date(scheduledAt).getTime() === draft.time,
            )
            if (draft && !isListed) {
              // It is on another page of the list
              void navigate(`/theses/${draft.thesisId}?phase=presentation`)
              return
            }

            const lastPage = Math.max(0, (res.data.totalPages ?? 0) - 1)
            if (page > lastPage) {
              // The last presentation of the last page was deleted
              setChosenPage({ list, page: lastPage })
              return
            }
            setResult({
              request,
              presentations: res.data.content ?? [],
              total: res.data.totalElements,
            })
          } else {
            // What is already shown stays
            setResult((prev) => (prev?.request === request ? prev : { request }))
            showSimpleError(getApiResponseErrorMessage(res))
          }
        },
      ),
    [groupId, isPast, list, navigate, page, request, version],
  )

  const theses = useThesesForPresentation()
  const [isCreating, setIsCreating] = useState(false)

  /** Shows the new draft: in this list if it belongs there, otherwise on the page of its thesis. */
  const showDraft = (thesis: IThesis, { visibility, date }: IPresentationValues) => {
    const isUpcoming = formatDate(date) >= formatDate(new Date())
    const hasList =
      researchGroups.length === 0 || researchGroups.some(({ id }) => id === thesis.researchGroup.id)

    if (!date || visibility !== 'PUBLIC' || !isUpcoming || !hasList) {
      void navigate(`/theses/${thesis.thesisId}?phase=presentation`)
      return
    }
    newDraft.current = {
      thesisId: thesis.thesisId,
      groupId: thesis.researchGroup.id,
      time: date.getTime(),
    }
    setChosenGroupId(thesis.researchGroup.id)
    if (isPast) {
      setSearchParams({}, { replace: true })
    }
    setVersion((prev) => prev + 1)
  }

  // Until the answer is there, the result still belongs to the previous list
  const current = result?.request === request ? result : undefined
  const days = current?.presentations && groupByDay(current.presentations)
  const earliestFirst = [...(days ?? [])]
  const shownDays = isPast
    ? earliestFirst.reverse().map(([day, items]) => [day, items.toReversed()] as const)
    : earliestFirst
  const newestPast = isPast && shownDays.at(0)?.[1].at(0)?.scheduledAt

  const calendarUrl =
    group && `${GLOBAL_CONFIG.server_host}/api/v2/calendar/presentations/${group.abbreviation}`

  const calendar = (
    <Stack>
      <MonthCalendar
        // Past ones start with the month of the newest one that is shown
        key={newestPast ? request : 'upcoming'}
        defaultMonth={newestPast ? new Date(newestPast) : undefined}
        label='Days with presentations'
        dayProps={(date) => {
          const count = days?.get(formatDate(date))?.length ?? 0
          return count > 0
            ? { marked: true, description: `${count} ${pluralize('presentation', count)}` }
            : { disabled: true }
        }}
        onSelect={(date) => showDay(formatDate(date))}
      />
      {(current?.total ?? 0) > PAGE_SIZE && (
        <p className={classes.hint}>Only shows the presentations on this page of the list.</p>
      )}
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
          title={isPast ? 'No past presentations' : 'No presentations planned'}
          description={
            isPast
              ? 'Public presentations appear here from the day after they took place.'
              : 'Public presentations appear here as soon as there is a draft.'
          }
        />
      ) : (
        <Stack>
          {shownDays.map(([day, presentations]) => {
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
          <ListPaginator
            label='Pages of the presentations'
            total={current.total ?? 0}
            page={page}
            pageSize={PAGE_SIZE}
            onPageChange={(next) => setChosenPage({ list, page: next })}
            hideSingleTotal
          />
        </Stack>
      )}
    </div>
  )

  return (
    <Stack className='tumaet-ui-root'>
      <PageHeader
        title='Presentations'
        actions={
          <>
            <Segments
              label='Period'
              options={PERIODS}
              value={isPast ? 'past' : 'upcoming'}
              onChange={(period) =>
                setSearchParams(period === 'past' ? { period } : {}, { replace: true })
              }
            />
            {theses.length > 0 && (
              <Button size='small' onClick={() => setIsCreating(true)}>
                Create presentation draft
              </Button>
            )}
          </>
        }
      />
      <CreatePresentationModal
        theses={theses}
        opened={isCreating}
        onClose={() => setIsCreating(false)}
        onCreated={showDraft}
      />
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
