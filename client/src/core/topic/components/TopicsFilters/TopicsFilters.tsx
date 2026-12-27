import { SelectButton } from '@tumaet/ui-react'
import { useTopicsContext } from '@/core/topic/providers/TopicsProvider/hooks'
import { TopicState } from '@/core/topic/requests/responses/topic'
import { formatTopicState } from '@/core/utils/format'
import classes from './TopicsFilters.module.css'

const TopicsFilters = () => {
  const { filters, setFilters, setPage } = useTopicsContext()

  const states = filters.states ?? []
  // Paused topics are still published and running, so the Open view lists them too
  const active = Object.values(TopicState).find((state) => states.includes(state))

  return (
    <SelectButton
      aria-label='Topic state'
      className={classes.states}
      size='small'
      items={Object.values(TopicState).map((state) => ({
        value: state,
        label: formatTopicState(state),
      }))}
      value={active ? [active] : []}
      onValueChange={([state]) => {
        // Clicking the active state would clear the selection, but one state is always selected
        if (!state) {
          return
        }

        setPage(0)
        setFilters((prev) => ({
          ...prev,
          states: state === TopicState.OPEN ? [TopicState.OPEN, TopicState.PAUSED] : [state],
        }))
      }}
    />
  )
}

export default TopicsFilters
