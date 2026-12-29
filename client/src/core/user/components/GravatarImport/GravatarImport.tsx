import { useState } from 'react'
import { Button } from '@tumaet/ui-react'
import { useAuthenticationContext } from '@/core/hooks/authentication'
import { doRequest } from '@/core/requests/request'
import type { IUser } from '@/core/user/requests/responses/user'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import classes from './GravatarImport.module.css'

interface IGravatarImportProps {
  disabled?: boolean
  /** Tells when an import starts and ends, for a dialog that has to stay open meanwhile. */
  onLoadingChange?: (loading: boolean) => void
}

/** Imports the profile picture that belongs to the email address of the user. It is saved right away. */
const GravatarImport = ({ disabled, onLoadingChange }: IGravatarImportProps) => {
  const { user, updateUser } = useAuthenticationContext()
  const [loading, setLoading] = useState(false)

  const importPicture = async () => {
    setLoading(true)
    onLoadingChange?.(true)

    try {
      const response = await doRequest<IUser>('/v2/user-info/import-profile-picture', {
        method: 'POST',
        requiresAuth: true,
      })

      if (response.ok) {
        updateUser(response.data)
        showSimpleSuccess('Profile picture imported')
      } else {
        showSimpleError('No profile picture found for your email address.')
      }
    } catch (error) {
      showSimpleError(
        error instanceof Error ? error.message : 'No profile picture found for your email address.',
      )
    } finally {
      setLoading(false)
      onLoadingChange?.(false)
    }
  }

  return (
    <div className={classes.import}>
      <Button
        variant='outlined'
        severity='secondary'
        size='small'
        onClick={() => void importPicture()}
        loading={loading}
        disabled={disabled || !user?.email}
      >
        Import from Gravatar
      </Button>
      <p>
        Gravatar is a service in the US. Our server asks it once for the picture that belongs to a
        hash of your email address. Your IP address is not sent.
      </p>
    </div>
  )
}

export default GravatarImport
