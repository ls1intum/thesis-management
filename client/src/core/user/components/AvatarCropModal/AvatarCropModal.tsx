import { useRef, useState } from 'react'
import { Button, Slider } from '@tumaet/ui-react'
import AvatarEditor, { type AvatarEditorRef } from 'react-avatar-editor'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { showSimpleError } from '@/core/utils/notification'
import classes from './AvatarCropModal.module.css'

/** Pictures are made smaller before they are uploaded, so large ones are fine. */
export const MAX_PICTURE_SIZE = 20 * 1024 * 1024

interface IAvatarCropModalProps {
  /** The dialog is open while there is a file. */
  file: File | undefined
  onClose: () => void
  onSave: (file: File) => unknown
}

const AvatarCropModal = ({ file, onClose, onSave }: IAvatarCropModalProps) => (
  <Modal title='Crop the picture' opened={Boolean(file)} onClose={onClose}>
    {file && <Crop file={file} onSave={onSave} />}
  </Modal>
)

const Crop = ({ file, onSave }: { file: File; onSave: (file: File) => unknown }) => {
  const editorRef = useRef<AvatarEditorRef | null>(null)
  const [scale, setScale] = useState(1)

  const save = async () => {
    const canvas = editorRef.current?.getImageScaledToCanvas().toDataURL()

    if (!canvas) {
      return
    }

    const data = await fetch(canvas).then((res) => res.blob())

    // Browsers return an empty image for pictures that are too large for a canvas. Saving that would replace the
    // current picture with nothing, so ask for another picture instead.
    if (data.size === 0) {
      showSimpleError('This image could not be processed. Please choose a smaller image.')
      return
    }

    onSave(new File([data], 'avatar.png'))
  }

  return (
    <ModalBody actions={<Button onClick={() => void save()}>Use this picture</Button>}>
      <p>Drag the picture, or move it with the arrow keys, until the circle shows what you want.</p>
      <div className={classes.editor}>
        <AvatarEditor
          ref={editorRef}
          image={file}
          width={256}
          height={256}
          border={16}
          borderRadius={128}
          scale={scale}
          color={[0, 0, 0, 0.55]}
          rotate={0}
        />
      </div>
      <div className={classes.zoom}>
        <span aria-hidden>Zoom</span>
        <Slider
          thumbLabels={['Zoom']}
          formatValue={(value) => `${Math.round(value * 100)} %`}
          value={scale}
          onValueChange={setScale}
          min={1}
          max={3}
          step={0.1}
        />
      </div>
    </ModalBody>
  )
}

export default AvatarCropModal
