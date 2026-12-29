import { NoteIcon } from '@phosphor-icons/react'
import { EmptyState, Paginator, Skeleton } from '@tumaet/ui-react'
import { LoadingFailed } from '@/core/ui/LoadingFailed'
import { Stack } from '@/core/ui/Stack'
import ThesisCommentElement from '@/thesis/components/ThesisCommentsList/components/ThesisCommentElement'
import { useThesisCommentsContext } from '@/thesis/providers/ThesisCommentsProvider/hooks'
import classes from './ThesisCommentsList.module.css'

const ThesisCommentsList = () => {
  const { thesis, comments, hasFailed, onRetry, deleteComment, limit, page, setPage } =
    useThesisCommentsContext()

  if (hasFailed) {
    return (
      <LoadingFailed title='The comments could not be loaded' headingLevel={4} onRetry={onRetry} />
    )
  }

  if (!comments) {
    return (
      <div role='status' aria-label='Loading comments'>
        <Stack>
          <Skeleton height={48} />
          <Skeleton height={48} />
        </Stack>
      </div>
    )
  }

  const items = comments.content ?? []

  return (
    <Stack>
      {items.length === 0 ? (
        <EmptyState
          variant='plain'
          headingLevel={4}
          icon={<NoteIcon />}
          title='No comments yet'
          description='Be the first to add a comment to this thesis.'
        />
      ) : (
        <ul className={classes.comments}>
          {items.map((comment) => (
            <li key={comment.commentId}>
              <ThesisCommentElement
                comment={comment}
                thesisId={thesis.thesisId}
                deleteComment={deleteComment}
              />
            </li>
          ))}
        </ul>
      )}
      {comments.totalPages > 1 && (
        <Paginator
          aria-label='Pages of the comments'
          totalRecords={comments.totalElements}
          page={page}
          pageSize={limit}
          showRowsPerPage={false}
          onPageChange={setPage}
        />
      )}
    </Stack>
  )
}

export default ThesisCommentsList
