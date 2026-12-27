import { useEffect, useState } from 'react'
import { Avatar } from '@tumaet/ui-react'
import { CustomAvatar } from '@/core/components/CustomAvatar/CustomAvatar'
import UploadArea from '@/core/components/UploadArea/UploadArea'
import { useLoggedInUser } from '@/core/hooks/authentication'
import AvatarCropModal, {
  MAX_PICTURE_SIZE,
} from '@/core/user/components/AvatarCropModal/AvatarCropModal'
import GravatarImport from '@/core/user/components/GravatarImport/GravatarImport'
import { formatUser } from '@/core/utils/format'
import classes from './AvatarInput.module.css'

interface IAvatarInputProps {
  /** Picture that was chosen but not saved yet. */
  value: File | undefined
  onChange: (file: File | undefined) => unknown
}

/** The profile picture and the ways to change it. */
const AvatarInput = ({ value, onChange }: IAvatarInputProps) => {
  const user = useLoggedInUser()

  // The object URL is created and revoked in the same effect, so a render that is thrown away (or a
  // Strict Mode remount) can neither leak nor break it.
  const [previewUrl, setPreviewUrl] = useState<string>()

  useEffect(() => {
    if (!value) {
      setPreviewUrl(undefined)
      return
    }

    const url = URL.createObjectURL(value)
    setPreviewUrl(url)

    return () => {
      URL.revokeObjectURL(url)
    }
  }, [value])

  const [file, setFile] = useState<File>()

  return (
    <div className={classes.picture}>
      {previewUrl ? (
        <Avatar src={previewUrl} name={formatUser(user)} size='xlarge' decorative />
      ) : (
        // The saved picture is only served to signed-in users (and publicly listed people), so it has to
        // be loaded with the login token; a plain image URL shows initials for most users.
        <CustomAvatar user={user} size='xlarge' />
      )}
      <UploadArea value={undefined} onChange={setFile} accept='image' maxSize={MAX_PICTURE_SIZE} />
      <GravatarImport />
      <AvatarCropModal
        file={file}
        onClose={() => setFile(undefined)}
        onSave={(cropped) => {
          onChange(cropped)
          setFile(undefined)
        }}
      />
    </div>
  )
}

export default AvatarInput
