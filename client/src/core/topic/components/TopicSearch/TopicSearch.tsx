import type { ReactNode } from 'react'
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
import { GLOBAL_CONFIG } from '@/core/config/global'
import type { ILightResearchGroup } from '@/core/group/requests/responses/researchGroup'
import type { ITopicSearch } from '@/core/topic/hooks/useTopicSearch'
import { CheckboxField } from '@/core/ui/CheckboxField'
import { formatThesisType } from '@/core/utils/format'
import classes from './TopicSearch.module.css'

interface ITopicSearchProps {
  search: ITopicSearch
  /** `undefined` while they are loading. */
  researchGroups: ILightResearchGroup[] | undefined
  /** `false` on the page of a research group. */
  withGroupFilter?: boolean
  /** Shown below the search field, such as the choice between two lists. */
  children?: ReactNode
}

/** Search field and filters of a topic list. */
export const TopicSearch = (props: ITopicSearchProps) => {
  const { search, researchGroups, withGroupFilter = true, children } = props

  const thesisTypes = Object.keys(GLOBAL_CONFIG.thesis_types).map((type) => ({
    value: type,
    label: formatThesisType(type),
  }))
  const groups = (researchGroups ?? [])
    .map(({ id, name }) => ({ value: id, label: name }))
    .sort((a, b) => a.label.localeCompare(b.label))

  const selectedGroups = withGroupFilter ? search.groups : []
  const count = search.types.length + selectedGroups.length

  return (
    <div className={classes.search}>
      <div className={classes.bar}>
        <SearchField
          value={search.text}
          onValueChange={search.setText}
          placeholder='Search topics'
          className={classes.field}
        />
        <Popover>
          <PopoverTrigger
            render={
              <Button
                variant='outlined'
                severity='secondary'
                icon={<FadersHorizontalIcon />}
                aria-label={count > 0 ? `Filter, ${count} active` : undefined}
              />
            }
          >
            Filter
          </PopoverTrigger>
          <PopoverPortal>
            <PopoverPositioner align='end' sideOffset={6} collisionPadding={12}>
              <PopoverPopup aria-label='Filter' className={classes.filter}>
                <Options
                  label='Thesis type'
                  options={thesisTypes}
                  value={search.types}
                  onChange={search.setTypes}
                />
                {withGroupFilter && groups.length > 0 && (
                  <Options
                    label='Research group'
                    options={groups}
                    value={search.groups}
                    onChange={search.setGroups}
                  />
                )}
              </PopoverPopup>
            </PopoverPositioner>
          </PopoverPortal>
        </Popover>
      </div>
      {count > 0 && (
        <div className={classes.active}>
          {search.types.map((type) => (
            <ActiveFilter
              key={type}
              label={formatThesisType(type)}
              onRemove={() => search.setTypes(search.types.filter((x) => x !== type))}
            />
          ))}
          {researchGroups &&
            selectedGroups.map((id) => (
              <ActiveFilter
                key={id}
                label={groups.find(({ value }) => value === id)?.label ?? 'Unknown research group'}
                onRemove={() => search.setGroups(search.groups.filter((x) => x !== id))}
              />
            ))}
        </div>
      )}
      {children}
    </div>
  )
}

const ActiveFilter = ({ label, onRemove }: { label: string; onRemove: () => void }) => (
  <Chip label={label} removable removeLabel={`Remove ${label}`} onRemove={onRemove} />
)

interface IOptionsProps {
  label: string
  options: Array<{ value: string; label: string }>
  value: string[]
  onChange: (value: string[]) => void
}

const Options = ({ label, options, value, onChange }: IOptionsProps) => (
  <fieldset className={classes.options}>
    <legend>{label}</legend>
    {options.map((option) => (
      <CheckboxField
        key={option.value}
        label={option.label}
        checked={value.includes(option.value)}
        onChange={(checked) =>
          onChange(checked ? [...value, option.value] : value.filter((x) => x !== option.value))
        }
      />
    ))}
  </fieldset>
)
