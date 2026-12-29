import { useState } from 'react'
import { useLocation } from 'react-router'
import { Avatar, Button } from '@tumaet/ui-react'
import { ChatsCircleIcon, ClockIcon, UsersThreeIcon } from '@phosphor-icons/react'
import type { Icon } from '@phosphor-icons/react'
import { useAuthenticationContext } from '@/core/hooks/authentication'
import { usePromptSlot } from '@/core/hooks/prompt-slot'
import { doRequest } from '@/core/requests/request'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import type { IUser } from '@/core/user/requests/responses/user'
import UploadArea from '@/core/components/UploadArea/UploadArea'
import { Loading } from '@/core/ui/Loading'
import { Modal, ModalBody } from '@/core/ui/Modal'
import AvatarCropModal, {
  MAX_PICTURE_SIZE,
} from '@/core/user/components/AvatarCropModal/AvatarCropModal'
import GravatarImport from '@/core/user/components/GravatarImport/GravatarImport'
import { formatUser } from '@/core/utils/format'
import classes from './ProfilePicturePrompt.module.css'

const DISABLE_PROMPT_STORAGE_KEY = 'profile_picture_prompt_disabled'

const isPromptDisabled = () => {
  try {
    return localStorage.getItem(DISABLE_PROMPT_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

const BENEFITS: Array<{ icon: Icon; title: string; text: string }> = [
  {
    icon: UsersThreeIcon,
    title: 'Get recognized',
    text: 'Advisors, supervisors and fellow students see who they are talking to in interviews, presentations and thesis discussions.',
  },
  {
    icon: ChatsCircleIcon,
    title: 'Make communication personal',
    text: 'A friendly face makes feedback rounds and questions feel less anonymous and easier to start.',
  },
  {
    icon: ClockIcon,
    title: 'Takes ten seconds',
    text: 'Upload a photo or import it from Gravatar. It is optional, and you can change it at any time.',
  },
]

const ProfilePicturePrompt = () => {
  const { user, updateUser } = useAuthenticationContext()
  const location = useLocation()

  const [dismissedForUserId, setDismissedForUserId] = useState<string>()
  const [file, setFile] = useState<File>()
  const [isUploading, setIsUploading] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  // Every way to answer the question changes the user, so only one of them can run at a time
  const isBusy = isUploading || isImporting

  const userId = user?.userId

  const shouldPrompt =
    Boolean(user) &&
    !user?.avatar &&
    !user?.avatarPromptDismissed &&
    dismissedForUserId !== userId &&
    location.pathname !== '/logout' &&
    !isPromptDisabled()

  const hasPromptSlot = usePromptSlot('profile-picture', shouldPrompt)

  const dismiss = async () => {
    // Close right away for this session; the server remembers the decision so the user is not asked again.
    setDismissedForUserId(userId)

    try {
      const response = await doRequest<IUser>('/v2/user-info/dismiss-avatar-prompt', {
        method: 'POST',
        requiresAuth: true,
      })

      if (!response.ok) {
        throw response.error ?? new Error(`Request failed with status ${response.status}`)
      }

      updateUser(response.data)
    } catch (error) {
      console.error('Failed to store that the profile picture prompt was dismissed', error)
      showSimpleError('Your choice could not be saved, so we may ask you again next time.')
    }
  }

  const upload = async (avatar: File) => {
    setFile(undefined)
    setIsUploading(true)

    try {
      const formData = new FormData()
      formData.append('avatar', avatar)

      const response = await doRequest<IUser>('/v2/user-info/avatar', {
        method: 'POST',
        requiresAuth: true,
        formData,
      })

      if (!response.ok) {
        throw new Error(
          response.error?.message ??
            'Could not save your profile picture. Please try another image.',
        )
      }

      updateUser(response.data)
      showSimpleSuccess('Profile picture saved')
    } catch (error) {
      showSimpleError(
        error instanceof Error ? error.message : 'Could not save your profile picture.',
      )
    } finally {
      setIsUploading(false)
    }
  }

  if (!user) {
    return null
  }

  return (
    <>
      <Modal
        opened={hasPromptSlot && !file}
        onClose={() => void dismiss()}
        title='Add a profile picture'
        size='medium'
        busy={isBusy}
      >
        <ModalBody
          actions={
            <Button
              variant='outlined'
              severity='secondary'
              onClick={() => void dismiss()}
              disabled={isBusy}
            >
              Maybe not
            </Button>
          }
        >
          <div className={classes.welcome}>
            <Avatar name={formatUser(user)} size='xlarge' decorative />
            <div>
              <h3>Put a face to your name</h3>
              <p>Welcome, {user.firstName ?? 'there'}! Here is why a profile picture helps.</p>
            </div>
          </div>
          <ul className={classes.benefits}>
            {BENEFITS.map((benefit) => (
              <li key={benefit.title}>
                <benefit.icon aria-hidden weight='bold' />
                <span>
                  <strong>{benefit.title}:</strong> {benefit.text}
                </span>
              </li>
            ))}
          </ul>
          {isBusy ? (
            <Loading>{isUploading ? 'Saving your picture' : 'Looking for your picture'}</Loading>
          ) : (
            <UploadArea
              value={undefined}
              onChange={setFile}
              accept='image'
              maxSize={MAX_PICTURE_SIZE}
            />
          )}
          <GravatarImport disabled={isUploading} onLoadingChange={setIsImporting} />
          <p className={classes.note}>
            We will not ask again. You can add a picture at any time in the settings.
          </p>
        </ModalBody>
      </Modal>
      <AvatarCropModal
        file={file}
        onClose={() => setFile(undefined)}
        onSave={(cropped) => void upload(cropped)}
      />
    </>
  )
}

export default ProfilePicturePrompt
