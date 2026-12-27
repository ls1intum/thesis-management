import { use, useEffect, useState } from 'react'
import type { IMinimalUser } from '@/core/user/requests/responses/user'
import type { AvatarSize } from '@tumaet/ui-react'
import { Avatar } from '@tumaet/ui-react'
import { formatUser } from '@/core/utils/format'
import { getAvatar, getAvatarPath } from '@/core/utils/user'
import { AuthenticationContext } from '@/core/providers/AuthenticationContext/context'
import { loadAvatar } from '@/core/components/CustomAvatar/avatarCache'

interface ICustomAvatarProps {
  user: IMinimalUser
  size?: AvatarSize
  /** Reads out the name of the person. Needed where the name is not written next to the picture. */
  standalone?: boolean
  className?: string
}

export const CustomAvatar = (props: ICustomAvatarProps) => {
  const { user, size, standalone = false, className } = props
  const auth = use(AuthenticationContext)
  const isAuthenticated = auth?.isAuthenticated ?? false
  const [blobUrl, setBlobUrl] = useState<string | undefined>(undefined)

  const avatarPath = getAvatarPath(user)

  useEffect(() => {
    if (!avatarPath || !isAuthenticated) {
      setBlobUrl(undefined)
      return
    }

    let cancelled = false

    void loadAvatar(avatarPath).then((url) => {
      if (!cancelled) {
        setBlobUrl(url)
      }
    })

    return () => {
      cancelled = true
    }
  }, [avatarPath, isAuthenticated])

  const src = isAuthenticated ? blobUrl : getAvatar(user)

  return (
    <Avatar
      src={src}
      name={formatUser(user)}
      size={size}
      decorative={!standalone}
      className={className}
    />
  )
}
