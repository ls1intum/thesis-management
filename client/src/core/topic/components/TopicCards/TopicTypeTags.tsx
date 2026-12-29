import {
  Popover,
  PopoverPopup,
  PopoverPortal,
  PopoverPositioner,
  PopoverTrigger,
  Tag,
} from '@tumaet/ui-react'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { formatThesisType } from '@/core/utils/format'
import classes from './TopicTypeTags.module.css'

interface ITopicTypeTagsProps {
  /** Without a type, every type is possible. */
  types: string[] | null | undefined
}

/** Short names, so that several types still fit into one line. Each of them explains itself. */
export const TopicTypeTags = ({ types }: ITopicTypeTagsProps) => {
  if (!types?.length) {
    return 'Any thesis type'
  }

  // The server returns them in any order
  const order = Object.keys(GLOBAL_CONFIG.thesis_types)

  return (
    <span className={classes.tags}>
      {types
        .toSorted((a, b) => order.indexOf(a) - order.indexOf(b))
        .map((type) => (
          <TypeTag
            key={type}
            shortName={formatThesisType(type, true)}
            name={formatThesisType(type)}
          />
        ))}
    </span>
  )
}

interface ITypeTagProps {
  shortName: string
  name: string
}

/** A popover, because a tooltip never opens on a touch screen. */
const TypeTag = ({ shortName, name }: ITypeTagProps) => (
  <Popover>
    <PopoverTrigger
      openOnHover
      delay={100}
      aria-label={`${shortName}, ${name}`}
      className={classes.trigger}
    >
      <Tag size='sm'>{shortName}</Tag>
    </PopoverTrigger>
    <PopoverPortal>
      <PopoverPositioner side='top' sideOffset={8} collisionPadding={12}>
        <PopoverPopup
          padding='none'
          initialFocus={false}
          aria-label={shortName}
          className={classes.popup}
        >
          {name}
        </PopoverPopup>
      </PopoverPositioner>
    </PopoverPortal>
  </Popover>
)
