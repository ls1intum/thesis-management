import type { ReactNode } from 'react'
import { useState } from 'react'
import { FadersHorizontalIcon } from '@phosphor-icons/react'
import {
  Button,
  Chip,
  Popover,
  PopoverPopup,
  PopoverPortal,
  PopoverPositioner,
  PopoverTrigger,
  SearchField,
} from '@tumaet/ui-react'
import { CheckboxField } from './CheckboxField'
import classes from './SearchFilters.module.css'
import type { IOption } from './SelectField'
import { SelectField } from './SelectField'

/** Longer lists get a field to find an option. */
const MAX_LENGTH_WITHOUT_FIELD = 10

export interface IFilter {
  label: string
  /** `undefined` while they are loading. */
  options: readonly IOption[] | undefined
  /** Chosen options. Without any, the list is not limited. */
  value: readonly string[]
  onChange: (value: string[]) => void
  /** Name of a chosen value that is not an option (any more). */
  unknownLabel?: string
}

interface ISearchFiltersProps {
  search: { label: string; value: string; onChange: (text: string) => void }
  filters: readonly IFilter[]
  /** For lists without columns to sort by. */
  sort?: { options: readonly IOption[]; value: string; onChange: (value: string) => void }
  /** Shown below the search field, such as the choice between two lists. */
  children?: ReactNode
}

/** Search field of a list, its filters behind a button, and the active ones below, where they can be removed. */
export const SearchFilters = ({ search, filters, sort, children }: ISearchFiltersProps) => {
  const count = filters.reduce((sum, { value }) => sum + value.length, 0)
  const title = sort ? 'Filter and sort' : 'Filter'

  return (
    <div className={classes.search}>
      <div className={classes.bar}>
        <SearchField
          value={search.value}
          onValueChange={search.onChange}
          placeholder={search.label}
          className={classes.field}
        />
        <Popover>
          <PopoverTrigger
            render={
              <Button
                variant='outlined'
                severity='secondary'
                icon={<FadersHorizontalIcon />}
                aria-label={count > 0 ? `${title}, ${count} active` : undefined}
              />
            }
          >
            {title}
          </PopoverTrigger>
          <PopoverPortal>
            <PopoverPositioner align='end' sideOffset={6} collisionPadding={12}>
              <PopoverPopup aria-label={title} className={classes.filter}>
                {sort && <SelectField label='Sort by' {...sort} />}
                {filters.map((filter) => (
                  <Options key={filter.label} {...filter} />
                ))}
              </PopoverPopup>
            </PopoverPositioner>
          </PopoverPortal>
        </Popover>
      </div>
      {count > 0 && (
        <div className={classes.active}>
          {filters.map((filter) => (
            <Active key={filter.label} {...filter} />
          ))}
        </div>
      )}
      {children}
    </div>
  )
}

const Active = ({ options, value, onChange, unknownLabel }: IFilter) =>
  options &&
  value.map((chosen) => {
    const label = options.find((option) => option.value === chosen)?.label ?? unknownLabel ?? chosen
    return (
      <Chip
        key={chosen}
        label={label}
        removable
        removeLabel={`Remove ${label}`}
        onRemove={() => onChange(value.filter((other) => other !== chosen))}
      />
    )
  })

const Options = ({ label, options = [], value, onChange }: IFilter) => {
  const [text, setText] = useState('')

  if (options.length === 0) {
    return null
  }

  const searched = text.trim().toLowerCase()
  const found = options.filter((option) => option.label.toLowerCase().includes(searched))

  return (
    <fieldset className={classes.options}>
      <legend>{label}</legend>
      {options.length > MAX_LENGTH_WITHOUT_FIELD && (
        <SearchField
          value={text}
          onValueChange={setText}
          placeholder={`Find ${label.toLowerCase()}`}
        />
      )}
      {found.map((option) => (
        <CheckboxField
          key={option.value}
          label={option.label}
          checked={value.includes(option.value)}
          onChange={(checked) =>
            onChange(
              checked ? [...value, option.value] : value.filter((other) => other !== option.value),
            )
          }
        />
      ))}
      {found.length === 0 && (
        <p role='status' className={classes.nothing}>
          Nothing found
        </p>
      )}
    </fieldset>
  )
}
