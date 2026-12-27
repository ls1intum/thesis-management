import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { Combobox } from '@tumaet/ui-react'
import { useDebounced } from '@/core/hooks/debounce'
import { ignoresEscape } from '@/core/ui/combobox'
import { ComboboxFrame } from '@/core/ui/ComboboxFrame'
import type { IFieldProps } from '@/core/ui/field-props'
import { Person } from '@/core/ui/Person'
import type { IMinimalUser } from '@/core/user/requests/responses/user'
import { formatUser } from '@/core/utils/format'
import { showSimpleError } from '@/core/utils/notification'
import classes from './PeopleField.module.css'

const TYPING_PAUSE = 500

export interface IPersonOption {
  id: string
  user: IMinimalUser
  /** Tells people with the same name apart, or says something about them. */
  details?: ReactNode
}

export interface IPeopleFieldProps extends IFieldProps {
  /** Only one person can be chosen: another choice replaces them. */
  single?: boolean
}

interface IPeopleFieldBaseProps extends IPeopleFieldProps {
  value: readonly string[]
  onChange: (value: string[]) => void
  /** People who are chosen from the start. */
  known: readonly IPersonOption[]
  /** Must stay the same function, otherwise the search starts again. Rejects with the reason as message. */
  search: (text: string, controller: AbortController) => Promise<IPersonOption[]>
}

/** Choice of people the server searches for. It is not asked before the field is used. */
export const PeopleField = (props: IPeopleFieldBaseProps) => {
  const { value, onChange, known, search, single = false, disabled, ...frame } = props

  const [opened, setOpened] = useState(false)
  const [text, setText] = useState('')
  const settledText = useDebounced(text.trim(), TYPING_PAUSE)
  /** `undefined` while the search is running. */
  const [found, setFound] = useState<IPersonOption[]>()
  // Those who were chosen must stay known when the next results do not contain them
  const [chosen, setChosen] = useState<IPersonOption[]>([])

  useEffect(() => {
    if (!opened) {
      return
    }

    const controller = new AbortController()
    const show = (people: IPersonOption[]) => !controller.signal.aborted && setFound(people)

    setFound(undefined)
    search(settledText, controller).then(show, (error: unknown) => {
      if (!controller.signal.aborted) {
        showSimpleError(error instanceof Error ? error.message : String(error))
        setFound([])
      }
    })

    return () => controller.abort()
  }, [opened, settledText, search])

  const people = new Map<string, IPersonOption>()
  for (const person of [...known, ...chosen, ...(found ?? [])]) {
    people.set(person.id, person)
  }
  for (const id of value) {
    if (!people.has(id)) {
      people.set(id, { id, user: { userId: id, firstName: null, lastName: null, avatar: null } })
    }
  }

  return (
    <Combobox
      multiple
      items={[...people.values()].map(({ id, user }) => ({
        key: id,
        value: id,
        label: formatUser(user, { withUniversityId: true }) || 'Unknown person',
      }))}
      filteredItems={(found ?? []).map((person) => person.id)}
      filter={null}
      renderItem={(item) => {
        const person = people.get(item.value)
        return (
          person && (
            <span className={classes.option}>
              <Person user={person.user} withUniversityId />
              {person.details}
            </span>
          )
        )
      }}
      value={value}
      onValueChange={(next, details) => {
        // Choosing the only person again would remove them
        const isChosenAgain = single && details.reason === 'item-press' && next.length === 0
        if (ignoresEscape(details) || isChosenAgain) {
          return
        }
        const ids = single ? next.slice(-1) : next
        setChosen(ids.flatMap((id) => people.get(id) ?? []))
        onChange(ids)
      }}
      onInputValueChange={setText}
      onOpenChange={setOpened}
      disabled={disabled}
    >
      <ComboboxFrame
        {...frame}
        multiple
        clearable
        placeholder={value.length === 0 ? 'Search…' : undefined}
        emptyMessage={found ? 'Nobody found' : 'Searching…'}
      />
    </Combobox>
  )
}
