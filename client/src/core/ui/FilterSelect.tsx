import type { ComponentProps } from 'react'
import { useEffect, useEffectEvent, useState } from 'react'
import { CaretDownIcon, MagnifyingGlassIcon } from '@phosphor-icons/react'
import {
  Combobox,
  ComboboxInput,
  ComboboxList,
  ComboboxPopup,
  ComboboxPortal,
  ComboboxPositioner,
  ComboboxTrigger,
  Select,
  SelectList,
  SelectPopup,
  SelectPortal,
  SelectPositioner,
  SelectTrigger,
} from '@tumaet/ui-react'
import classes from './FilterSelect.module.css'
import type { IOption } from './SelectField'

/** Option that stands for "no filter". Choosing it removes all others. */
const ALL = ''
const EXTRA = 'EXTRA'

interface IFilterOption extends IOption {
  /** Small text below the label, in a searchable list. */
  hint?: string
  /** Always stays at the top of a searchable list. */
  pinned?: boolean
}

export interface IFilter {
  label: string
  /** `undefined` while they are loading. */
  options: readonly IFilterOption[] | undefined
  /** Chosen options. Without any, the list is not limited. */
  value: readonly string[]
  onChange: (value: string[]) => void
  /** For options that somebody creates, such as topics: there can be hundreds, so they can be searched. */
  searchable?: boolean
  /** Name of a chosen value that is not an option (any more). */
  unknownLabel?: string
  /** What the list can show besides the chosen options, such as applications without a topic. */
  extra?: {
    label: string
    hint: string
    /** Follows the chosen options on the button, such as "My topics + suggested". */
    short: string
    /** Name of all options without this one. */
    allOthers: string
    checked: boolean
    onChange: (checked: boolean) => void
  }
}

/** Button that shows what a list is limited to, and opens the options. */
export const FilterSelect = (props: IFilter) => {
  const { label, options, value, onChange, searchable = false, unknownLabel, extra } = props

  // The library cannot show a choice without its option, such as a research group that is gone
  const missing = options
    ? value.filter((chosen) => !options.some((option) => option.value === chosen))
    : []
  const items: Array<IFilterOption & { key: string }> = [
    { value: ALL, label: extra?.allOthers ?? 'All', pinned: true },
    ...(options ?? []),
    ...missing.map((chosen) => ({ value: chosen, label: unknownLabel ?? chosen })),
    ...(extra ? [{ value: EXTRA, label: extra.label, hint: extra.hint, pinned: true }] : []),
  ].map((option) => ({ key: option.value, ...option }))

  const choose = (next: string[]) => {
    if (extra && next.includes(EXTRA) !== extra.checked) {
      extra.onChange(!extra.checked)
      return
    }
    const others = next.filter((chosen) => chosen !== EXTRA && chosen !== ALL)
    onChange(next.includes(ALL) && value.length > 0 ? [] : others)
  }

  const root = {
    items,
    multiple: true as const,
    value: [...(value.length > 0 && options ? value : [ALL]), ...(extra?.checked ? [EXTRA] : [])],
    onValueChange: choose,
    disabled: options === undefined,
  }

  const chosen = items.find((item) => item.value === (value[0] ?? ALL))?.label
  const text =
    value.length === 0
      ? extra?.checked === false
        ? extra.allOthers
        : 'All'
      : chosen &&
        [
          value.length > 1 ? `${value.length} chosen` : chosen,
          ...(extra?.checked ? [extra.short] : []),
        ].join(' + ')
  const trigger = {
    'aria-label': label,
    'data-active': value.length > 0 || extra?.checked === false || undefined,
    'data-long': searchable || undefined,
    className: classes.trigger,
  }

  if (searchable) {
    return <SearchableSelect label={label} root={root} trigger={trigger} text={text} />
  }

  return (
    <Select {...root}>
      <SelectTrigger {...trigger}>
        <Text label={label}>{text}</Text>
      </SelectTrigger>
      <SelectPortal>
        <SelectPositioner align='start'>
          <SelectPopup>
            <SelectList aria-label={label} className={classes.list} />
          </SelectPopup>
        </SelectPositioner>
      </SelectPortal>
    </Select>
  )
}

interface ISearchableSelectProps {
  label: string
  root: {
    items: Array<IFilterOption & { key: string }>
    multiple: true
    value: readonly string[]
    onValueChange: (value: string[]) => void
    disabled: boolean
  }
  trigger: ComponentProps<'button'>
  text: string | undefined
}

const SearchableSelect = ({ label, root, trigger, text }: ISearchableSelectProps) => {
  const [opened, setOpened] = useState(false)
  const [search, setSearch] = useState('')

  /**
   * Chosen options come first, so that they can be removed without looking for them. They only move there when
   * the list opens or the search changes: nothing moves away under the mouse while somebody chooses.
   */
  const [first, setFirst] = useState(root.value)
  const moveChosenToTop = useEffectEvent(() => setFirst(root.value))
  useEffect(() => moveChosenToTop(), [opened, search])

  const rank = ({ value, pinned }: IFilterOption) => (pinned ? 0 : first.includes(value) ? 1 : 2)
  const items = root.items.toSorted((a, b) => rank(a) - rank(b))
  const lastPinned = items.findLast(({ pinned }) => pinned)?.value

  return (
    <Combobox
      {...root}
      items={items}
      renderItem={({ value, label: name }) => (
        <Option
          name={name}
          option={items.find((item) => item.value === value)}
          last={lastPinned === value}
        />
      )}
      open={opened}
      onOpenChange={(next) => {
        setOpened(next)
        setSearch('')
      }}
      inputValue={search}
      // The text stays after a choice, so that several options can be chosen from what was found
      onInputValueChange={(next, { reason }) => reason === 'input-change' && setSearch(next)}
    >
      <ComboboxTrigger {...trigger}>
        <Text label={label}>{text}</Text>
        <CaretDownIcon aria-hidden className={classes.caret} />
      </ComboboxTrigger>
      <ComboboxPortal>
        <ComboboxPositioner align='start' collisionPadding={16}>
          <ComboboxPopup aria-label={label} className={classes.popup}>
            <div className={classes.finder}>
              <MagnifyingGlassIcon aria-hidden />
              <ComboboxInput
                aria-label={`Find ${label.toLowerCase()}`}
                placeholder={`Find ${label.toLowerCase()}`}
              />
            </div>
            <ComboboxList
              aria-label={label}
              emptyMessage='Nothing found'
              className={classes.list}
            />
          </ComboboxPopup>
        </ComboboxPositioner>
      </ComboboxPortal>
    </Combobox>
  )
}

interface IOptionProps {
  name: string
  option: IFilterOption | undefined
  /** The last one that always stays at the top. */
  last: boolean
}

const Option = ({ name, option, last }: IOptionProps) => (
  <span className={classes.option} data-last={last || undefined}>
    {name}
    {option?.hint && <small>{option.hint}</small>}
  </span>
)

export interface ISort {
  options: readonly IOption[]
  value: string
  onChange: (value: string) => void
}

/** Order of a list, next to its filters. */
export const SortSelect = ({ options, value, onChange }: ISort) => (
  <Select
    items={options.map((option) => ({ key: option.value, ...option }))}
    value={value}
    onValueChange={(next) => next !== null && onChange(next)}
  >
    <SelectTrigger aria-label='Sort by' className={classes.trigger}>
      <Text label='Sort'>{options.find((option) => option.value === value)?.label}</Text>
    </SelectTrigger>
    <SelectPortal>
      <SelectPositioner align='end'>
        <SelectPopup>
          <SelectList aria-label='Sort by' />
        </SelectPopup>
      </SelectPositioner>
    </SelectPortal>
  </Select>
)

const Text = ({ label, children }: { label: string; children: string | undefined }) => (
  <span className={classes.text}>
    <span className={classes.label}>{children ? `${label}: ` : label}</span>
    {children}
  </span>
)
