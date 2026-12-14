import type { TextProps } from '@mantine/core'
import { Anchor, Text } from '@mantine/core'
import type { CSSProperties } from 'react'
import type { IMinimalResearchGroup } from '@/core/group/requests/responses/researchGroup'

interface IResearchGroupLinkProps extends Pick<TextProps, 'size' | 'truncate'> {
  group: IMinimalResearchGroup | undefined
  style?: CSSProperties
}

function websiteOf(group: IMinimalResearchGroup | undefined): string | undefined {
  const url = group?.websiteUrl?.trim()
  if (!url) {
    return undefined
  }
  try {
    const { protocol } = new URL(url)
    return protocol === 'http:' || protocol === 'https:' ? url : undefined
  } catch {
    return undefined
  }
}

/**
 * The research group's name, linked to the group's website in a new tab when it has one (#1090).
 * Clicks on the link don't reach the surrounding element, so a table row that opens the thesis,
 * topic or application on click stays where it is.
 */
const ResearchGroupLink = ({ group, size = 'sm', truncate, style }: IResearchGroupLinkProps) => {
  const name = group?.name ?? ''
  const website = websiteOf(group)

  if (!website) {
    return (
      <Text size={size} truncate={truncate} style={style}>
        {name}
      </Text>
    )
  }

  return (
    <Anchor
      href={website}
      target='_blank'
      rel='noopener noreferrer'
      size={size}
      truncate={truncate}
      // An inline link ignores truncation and overflows narrow table cells; keep it within them.
      style={
        truncate
          ? { display: 'inline-block', maxWidth: '100%', verticalAlign: 'bottom', ...style }
          : style
      }
      onClick={(event) => event.stopPropagation()}
    >
      {name}
    </Anchor>
  )
}

export default ResearchGroupLink
