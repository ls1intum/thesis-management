import { DownloadSimpleIcon, EyeIcon, TrashIcon } from '@phosphor-icons/react'
import { AuthenticatedFileDownloadButton } from '@/core/components/AuthenticatedFileDownloadButton/AuthenticatedFileDownloadButton'
import { AuthenticatedFilePreviewButton } from '@/core/components/AuthenticatedFilePreviewButton/AuthenticatedFilePreviewButton'
import ConfirmationButton from '@/core/components/ConfirmationButton/ConfirmationButton'
import { CustomAvatar } from '@/core/components/CustomAvatar/CustomAvatar'
import FileElement from '@/core/components/FileElement/FileElement'
import { useUser } from '@/core/hooks/authentication'
import { formatDateTime, formatUser } from '@/core/utils/format'
import type { IThesisComment } from '@/thesis/requests/responses/thesis'
import classes from '../ThesisCommentsList.module.css'

interface IThesisCommentElementProps {
  comment: IThesisComment
  thesisId: string
  deleteComment: (comment: IThesisComment) => void
}

const ThesisCommentElement = ({ comment, thesisId, deleteComment }: IThesisCommentElementProps) => {
  const user = useUser()
  const fileUrl = `/v2/theses/${thesisId}/comments/${comment.commentId}/file`

  return (
    <div className={classes.comment}>
      <CustomAvatar user={comment.createdBy} />
      <div>
        <div className={classes.author}>{formatUser(comment.createdBy)}</div>
        <div className={classes.date}>{formatDateTime(comment.createdAt)}</div>
      </div>
      {user?.userId === comment.createdBy.userId && (
        <ConfirmationButton
          severity='danger'
          variant='text'
          size='small'
          icon={<TrashIcon />}
          aria-label='Delete comment'
          confirmationTitle='Delete comment?'
          confirmationText='The comment and its file will be removed permanently.'
          onClick={() => deleteComment(comment)}
        />
      )}
      <div className={classes.content}>
        {comment.message?.trim() && <p>{comment.message}</p>}
        {comment.uploadName && (
          <FileElement
            name={comment.uploadName}
            actions={
              <>
                <AuthenticatedFilePreviewButton
                  url={fileUrl}
                  filename={comment.uploadName}
                  type='any'
                  severity='secondary'
                  variant='text'
                  size='small'
                  icon={<EyeIcon />}
                  aria-label={`Show ${comment.uploadName}`}
                />
                <AuthenticatedFileDownloadButton
                  url={fileUrl}
                  filename={comment.uploadName}
                  severity='secondary'
                  variant='text'
                  size='small'
                  icon={<DownloadSimpleIcon />}
                  aria-label={`Download ${comment.uploadName}`}
                />
              </>
            }
          />
        )}
      </div>
    </div>
  )
}

export default ThesisCommentElement
