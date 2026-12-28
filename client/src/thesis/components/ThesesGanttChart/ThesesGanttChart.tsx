import { useMemo, useState } from 'react'
import { PresentationIcon } from '@phosphor-icons/react'
import { EmptyState } from '@tumaet/ui-react'
import { ThesisStateColor, ThesisTypeColor } from '@/core/config/colors'
import { ListPaginator } from '@/core/ui/ListPaginator'
import { Loading } from '@/core/ui/Loading'
import { Person } from '@/core/ui/Person'
import { arrayUnique } from '@/core/utils/array'
import {
  formatDate,
  formatDateTime,
  formatPresentationType,
  formatThesisState,
  formatThesisType,
} from '@/core/utils/format'
import type { IGanttChartDataElement } from '@/thesis/components/GanttChart/context'
import GanttChart from '@/thesis/components/GanttChart/GanttChart'
import ThesisPreviewModal from '@/thesis/components/ThesisPreviewModal/ThesisPreviewModal'
import { useThesesContext } from '@/thesis/providers/ThesesProvider/hooks'
import { ThesisState } from '@/thesis/requests/responses/thesis'
import classes from './ThesesGanttChart.module.css'

/** Phases of the theses of the surrounding `ThesesProvider`, grouped by supervisor. */
const ThesesGanttChart = () => {
  const { theses, page, setPage, limit } = useThesesContext()

  const [openedThesisId, setOpenedThesisId] = useState<string>()

  const currentTime = useMemo(() => Date.now(), [])

  const data = useMemo<IGanttChartDataElement[]>(() => {
    const result: IGanttChartDataElement[] = []

    for (const thesis of theses?.content ?? []) {
      const getAdjustedStartDate = (state: ThesisState, startDate: Date) => {
        if (state === ThesisState.PROPOSAL && thesis.startDate) {
          // Overwrite start date if it's in the writing phase
          return new Date(Math.min(startDate.getTime(), new Date(thesis.startDate).getTime()))
        }

        if (state === ThesisState.WRITING && thesis.startDate) {
          // Use thesis start date if before writing phase has been started
          return new Date(thesis.startDate)
        }

        if (state === ThesisState.SUBMITTED && thesis.endDate) {
          // Use thesis end date if thesis was submitted after end date
          return new Date(Math.min(startDate.getTime(), new Date(thesis.endDate).getTime()))
        }

        return startDate
      }

      const getAdjustedEndDate = (state: ThesisState, startDate: Date, endDate: Date) => {
        if (state === ThesisState.PROPOSAL && state === thesis.state) {
          // Proposal phase should be at least 4 weeks long if not completed yet
          return new Date(Math.max(endDate.getTime(), startDate.getTime() + 3600 * 24 * 28 * 1000))
        } else if (state === ThesisState.PROPOSAL && thesis.startDate) {
          // End proposal phase when thesis is started
          return new Date(thesis.startDate)
        }

        if (state === ThesisState.WRITING && thesis.endDate) {
          // Writing phase should end at endDate if not completed yet
          if (thesis.state === ThesisState.WRITING) {
            return new Date(thesis.endDate)
          }

          return new Date(Math.min(endDate.getTime(), new Date(thesis.endDate).getTime()))
        }

        return endDate
      }

      const supervisor = (thesis.supervisors ?? [])[0]
      if (!supervisor) continue

      // Every row has the height of one line, so only the first student fits
      const student = (thesis.students ?? [])[0]

      result.push({
        id: thesis.thesisId,
        groupId: supervisor.userId,
        groupNode: <Person user={supervisor} />,
        columns: [
          student && <Person key='student' user={student} />,
          <span key='title' className={classes.title}>
            <span
              className={classes.type}
              style={{ backgroundColor: ThesisTypeColor[thesis.type] }}
            />
            <span className={classes.text}>{thesis.title}</span>
          </span>,
          <span key='keywords' className={classes.text}>
            {(thesis.keywords ?? []).join(', ')}
          </span>,
        ],
        timeline: (thesis.states ?? []).map((state) => ({
          id: state.state,
          startDate: getAdjustedStartDate(state.state, new Date(state.startedAt)),
          endDate: getAdjustedEndDate(
            state.state,
            new Date(state.startedAt),
            new Date(state.endedAt),
          ),
          color: ThesisStateColor[state.state],
        })),
        events: (thesis.presentations ?? []).map((presentation) => ({
          id: presentation.presentationId,
          icon: <PresentationIcon weight='fill' />,
          time: new Date(presentation.scheduledAt),
        })),
      })
    }

    return result
  }, [theses])

  if (!theses) {
    return <Loading>Loading theses</Loading>
  }

  const content = theses.content ?? []

  if (content.length === 0) {
    return <EmptyState variant='plain' title='No theses to show' />
  }

  const visibleTypes = arrayUnique(content.map(({ type }) => type))
  const visibleStates = arrayUnique(
    content.flatMap(({ states = [] }) =>
      states.filter(({ startedAt, endedAt }) => startedAt !== endedAt).map(({ state }) => state),
    ),
  )
  const hasKeywords = content.some(({ keywords = [] }) => keywords.length > 0)

  return (
    <div>
      <GanttChart
        columns={[
          { label: 'Student', width: '11rem' },
          { label: 'Thesis', width: '14rem' },
          ...(hasKeywords ? [{ label: 'Keywords', width: '10rem' }] : []),
        ]}
        data={data}
        minRange={[currentTime - 1000 * 3600 * 24 * 365 * 2, currentTime + 1000 * 3600 * 24 * 365]}
        rangeStorageKey='thesis-gantt-chart'
        renderPreview={(item, part, event) => {
          const thesis = content.find(({ thesisId }) => thesisId === item.id)
          const presentation = (thesis?.presentations ?? []).find(
            ({ presentationId }) => presentationId === event?.id,
          )

          return (
            <div className={classes.preview}>
              <strong>{thesis?.title}</strong>
              {part && (
                <span>
                  {formatThesisState(part.id as ThesisState)}: {formatDate(part.startDate)} to{' '}
                  {formatDate(part.endDate)}
                </span>
              )}
              {presentation && (
                <span>
                  {formatPresentationType(presentation.type)} presentation:{' '}
                  {formatDateTime(presentation.scheduledAt)}
                </span>
              )}
            </div>
          )
        }}
        onItemClick={(item) => setOpenedThesisId(item.id)}
      />
      <ul className={classes.legend} aria-label='Legend'>
        {visibleTypes.map((type) => (
          <li key={type}>
            <span className={classes.type} style={{ backgroundColor: ThesisTypeColor[type] }} />
            {formatThesisType(type)}
          </li>
        ))}
        {visibleStates.map((state) => (
          <li key={state}>
            <span className={classes.state} style={{ backgroundColor: ThesisStateColor[state] }} />
            {formatThesisState(state)}
          </li>
        ))}
      </ul>
      <ListPaginator
        hideSingleTotal
        label='Pages of the theses'
        total={theses.totalElements}
        page={page}
        pageSize={limit}
        onPageChange={setPage}
      />
      <ThesisPreviewModal
        opened={Boolean(openedThesisId)}
        onClose={() => setOpenedThesisId(undefined)}
        thesisId={openedThesisId}
      />
    </div>
  )
}

export default ThesesGanttChart
