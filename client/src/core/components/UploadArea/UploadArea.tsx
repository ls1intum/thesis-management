import { useEffect, useId, useRef, useState } from 'react'
import { UploadSimpleIcon } from '@phosphor-icons/react'
import { Button, ProgressSpinner } from '@tumaet/ui-react'
import type { UploadFileType } from '@/core/config/types'
import FilePreview from '@/core/components/FilePreview/FilePreview'
import { describeAcceptedFiles, getAcceptAttribute, getFileProblem } from '@/core/utils/file'
import classes from './UploadArea.module.css'

interface IUploadAreaProps {
  value: File | undefined
  onChange: (file: File | undefined) => unknown
  maxSize: number
  accept: UploadFileType
  label?: string
  required?: boolean
  /** What the form has to say about it, such as that it is missing. */
  error?: string
  /** The server has a file that is not here yet. Until then, no other one can be chosen. */
  loading?: boolean
}

/** Field for one file: chosen with a click or the keyboard, or dropped. */
const UploadArea = (props: IUploadAreaProps) => {
  const { label, required, value, onChange, maxSize, accept, error, loading = false } = props

  const [dragging, setDragging] = useState(false)
  const [refusal, setRefusal] = useState<string>()
  const problem = refusal ?? error
  const inputRef = useRef<HTMLInputElement>(null)
  const removed = useRef(false)

  const id = useId()
  const labelId = `${id}-label`
  const promptId = `${id}-prompt`
  const hintId = `${id}-hint`
  const problemId = `${id}-problem`

  // The button that removed the file is gone, so the focus moves to the field
  useEffect(() => {
    if (!value && removed.current) {
      removed.current = false
      inputRef.current?.focus()
    }
  }, [value])

  const onSelect = (file: File | undefined) => {
    if (!file || loading) return

    const nextRefusal = getFileProblem(file, accept, maxSize)
    setRefusal(nextRefusal)
    if (!nextRefusal) {
      onChange(file)
    }
  }

  return (
    <div
      role='group'
      aria-labelledby={label ? labelId : promptId}
      className={classes.field}
      onDragOver={(event) => {
        event.preventDefault()
        setDragging(!loading)
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setDragging(false)
        }
      }}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        onSelect(event.dataTransfer.files[0])
      }}
    >
      {label && (
        <div id={labelId} className={classes.label}>
          {label}
          {required && <span aria-hidden='true'> *</span>}
        </div>
      )}
      <label
        className={classes.dropArea}
        data-dragging={dragging || undefined}
        data-loading={loading || undefined}
        hidden={!!value}
      >
        <input
          ref={inputRef}
          type='file'
          className='tumaet-ui-sr-only'
          accept={getAcceptAttribute(accept)}
          required={required && !value}
          aria-labelledby={label ? `${labelId} ${promptId}` : promptId}
          aria-describedby={problem ? `${hintId} ${problemId}` : hintId}
          aria-invalid={problem ? true : undefined}
          // Not `disabled`: the form leads here to say why it cannot be saved yet
          aria-disabled={loading || undefined}
          onClick={(event) => loading && event.preventDefault()}
          onChange={(event) => {
            onSelect(event.currentTarget.files?.[0])
            // Otherwise choosing the same file again would not be noticed
            event.currentTarget.value = ''
          }}
        />
        {loading ? (
          <ProgressSpinner aria-hidden />
        ) : (
          <UploadSimpleIcon className={classes.icon} aria-hidden='true' />
        )}
        <span id={promptId} className={classes.prompt}>
          {loading ? 'Loading your stored file' : 'Choose a file or drop it here'}
        </span>
        <span id={hintId} className={classes.hint}>
          {describeAcceptedFiles(accept, maxSize)}
        </span>
      </label>
      {value && (
        <div className={classes.chosen}>
          <FilePreview file={value} type={accept} />
          <div className={classes.actions}>
            <Button
              severity='secondary'
              variant='outlined'
              size='small'
              onClick={() => inputRef.current?.click()}
            >
              Choose another file
            </Button>
            <Button
              severity='secondary'
              variant='text'
              size='small'
              onClick={() => {
                removed.current = true
                setRefusal(undefined)
                onChange(undefined)
              }}
            >
              Remove file
            </Button>
          </div>
        </div>
      )}
      {problem && (
        <p id={problemId} role='alert' className={classes.problem}>
          {problem}
        </p>
      )}
    </div>
  )
}

export default UploadArea
