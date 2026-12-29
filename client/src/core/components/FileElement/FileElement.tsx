import type { ReactNode } from 'react'
import {
  FileAudioIcon,
  FileIcon,
  FileImageIcon,
  FilePdfIcon,
  FileVideoIcon,
} from '@phosphor-icons/react'
import classes from './FileElement.module.css'

interface IFileElementProps {
  name: string
  /** In bytes. */
  size?: number
  actions?: ReactNode
}

const ICONS = [
  { icon: FilePdfIcon, extensions: ['pdf'] },
  {
    icon: FileImageIcon,
    extensions: ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'svg', 'webp', 'tiff', 'ico'],
  },
  { icon: FileAudioIcon, extensions: ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'] },
  { icon: FileVideoIcon, extensions: ['mp4', 'avi', 'mov', 'wmv', 'flv', 'webm', 'mkv'] },
]

/** Name of a file with an icon for its kind, and what can be done with it. */
const FileElement = ({ name, size, actions }: IFileElementProps) => {
  const extension = name.split('.').pop()?.toLowerCase() ?? ''
  const Icon = ICONS.find(({ extensions }) => extensions.includes(extension))?.icon ?? FileIcon

  return (
    <div className={classes.file}>
      <Icon className={classes.icon} aria-hidden='true' />
      <div className={classes.text}>
        <div className={classes.name}>{name}</div>
        {size !== undefined && (
          <div className={classes.size}>{(size / (1024 * 1024)).toFixed(2)} MB</div>
        )}
      </div>
      {actions && <div className={classes.actions}>{actions}</div>}
    </div>
  )
}

export default FileElement
