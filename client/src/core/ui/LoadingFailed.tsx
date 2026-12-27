import { Button, EmptyState } from '@tumaet/ui-react'

interface ILoadingFailedProps {
  /** Says what is missing, such as "The members could not be loaded". */
  title: string
  headingLevel?: 2 | 3 | 4
  onRetry: () => void
  /** The next attempt is running. */
  retrying?: boolean
}

/**
 * Takes the place of a list or section that could not be loaded. Never show the text of an empty
 * list then: nobody knows whether it is empty.
 */
export const LoadingFailed = (props: ILoadingFailedProps) => {
  const { title, headingLevel, onRetry, retrying } = props

  return (
    <EmptyState
      variant='plain'
      headingLevel={headingLevel}
      title={title}
      actions={
        <Button loading={retrying} onClick={onRetry}>
          Try again
        </Button>
      }
    />
  )
}
