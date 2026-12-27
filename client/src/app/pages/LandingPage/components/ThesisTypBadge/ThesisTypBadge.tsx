import type { CSSProperties } from 'react'
import { ThesisTypeColor } from '@/core/config/colors'
import { formatThesisType } from '@/core/utils/format'
import classes from './ThesisTypBadge.module.css'

interface ThesisTypeBadgeProps {
  type: string
  /** `gray` for the muted color of the theme, or a CSS color. */
  textColor?: string
  fontWeight?: number | string
  textSize?: 'sm' | 'xs' | 'md' | 'lg' | 'xl' | (string & {}) | undefined
}

/** Type of a thesis with a dot in the color of the type. */
const ThesisTypeBadge = ({
  type,
  textColor,
  fontWeight,
  textSize = 'sm',
}: ThesisTypeBadgeProps) => {
  const isMuted = textColor === 'gray'
  const isLong = type.toUpperCase() === 'INTERDISCIPLINARY_PROJECT'

  return (
    <span
      className={classes.badge}
      data-size={textSize}
      data-muted={isMuted || undefined}
      style={{ color: isMuted ? undefined : textColor, fontWeight }}
    >
      <span
        aria-hidden
        className={classes.dot}
        style={{ '--type-color': ThesisTypeColor[type.toUpperCase()] } as CSSProperties}
      />
      {formatThesisType(type, isLong)}
    </span>
  )
}

export default ThesisTypeBadge
