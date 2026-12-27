import type { IMinimalResearchGroup } from '@/core/group/requests/responses/researchGroup'

interface IResearchGroupLinkProps {
  group: IMinimalResearchGroup | undefined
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
const ResearchGroupLink = ({ group }: IResearchGroupLinkProps) => {
  const website = websiteOf(group)

  if (!website) {
    return <span>{group?.name}</span>
  }

  return (
    <a
      href={website}
      target='_blank'
      rel='noopener noreferrer'
      onClick={(event) => event.stopPropagation()}
    >
      {group?.name}
    </a>
  )
}

export default ResearchGroupLink
