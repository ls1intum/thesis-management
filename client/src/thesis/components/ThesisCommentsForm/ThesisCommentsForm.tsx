import { useState } from 'react'
import { PaperclipIcon, XIcon } from '@phosphor-icons/react'
import { Button, Textarea } from '@tumaet/ui-react'
import FileElement from '@/core/components/FileElement/FileElement'
import { UploadFileButton } from '@/core/components/UploadFileButton/UploadFileButton'
import { Row } from '@/core/ui/Row'
import { Stack } from '@/core/ui/Stack'
import { useThesisCommentsContext } from '@/thesis/providers/ThesisCommentsProvider/hooks'
import { isThesisClosed } from '@/thesis/utils/thesis'

const ThesisCommentsForm = () => {
  const { postComment, posting, thesis } = useThesisCommentsContext()

  const [message, setMessage] = useState('')
  const [file, setFile] = useState<File>()

  if (isThesisClosed(thesis)) {
    return null
  }

  const onPost = async () => {
    if (await postComment(message, file)) {
      setMessage('')
      setFile(undefined)
    }
  }

  return (
    <Stack gap='sm'>
      <Textarea
        aria-label='Comment'
        placeholder='Add a comment or file...'
        rows={3}
        value={message}
        disabled={posting}
        onChange={(event) => setMessage(event.currentTarget.value)}
      />
      {file && (
        <FileElement
          name={file.name}
          size={file.size}
          actions={
            <Button
              severity='secondary'
              variant='text'
              size='small'
              icon={<XIcon />}
              aria-label={`Remove ${file.name}`}
              onClick={() => setFile(undefined)}
            />
          }
        />
      )}
      <Row gap='sm' spread>
        <UploadFileButton
          onUpload={setFile}
          maxSize={25 * 1024 * 1024}
          accept='any'
          confirmLabel='Attach'
          severity='secondary'
          variant='text'
          size='small'
          icon={<PaperclipIcon />}
          disabled={Boolean(file)}
          title={file && 'Only one file per comment'}
        >
          Attach file
        </UploadFileButton>
        <Button
          size='small'
          disabled={!message.trim() && !file}
          loading={posting}
          onClick={() => void onPost()}
        >
          Post comment
        </Button>
      </Row>
    </Stack>
  )
}

export default ThesisCommentsForm
