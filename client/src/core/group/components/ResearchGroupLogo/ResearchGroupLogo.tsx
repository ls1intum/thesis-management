import { useState } from 'react'
import { GLOBAL_CONFIG } from '@/core/config/global'
import type { ILightResearchGroup } from '@/core/group/requests/responses/researchGroup'
import classes from './ResearchGroupLogo.module.css'

/** Address of the logo, or undefined if the group has none. */
export const getLogoUrl = ({ id, logoVersion }: Pick<ILightResearchGroup, 'id' | 'logoVersion'>) =>
  logoVersion
    ? `${GLOBAL_CONFIG.server_host}/api/v2/research-groups/${id}/logo?version=${logoVersion}`
    : undefined

interface IResearchGroupLogoProps {
  src: string | undefined
  /** Only needed where the name of the group is not written next to it. */
  alt?: string
}

/** The logo of a research group in a box that has the same size for every logo, also while it is loading. */
export const ResearchGroupLogo = ({ src, alt = '' }: IResearchGroupLogoProps) => {
  const [failedSrc, setFailedSrc] = useState<string>()

  if (!src || src === failedSrc) {
    return null
  }

  return (
    // Many logos are dark on a transparent background, so the box is also light in dark mode
    <div className={classes.plate} data-theme='light'>
      <img src={src} alt={alt} onError={() => setFailedSrc(src)} />
    </div>
  )
}
