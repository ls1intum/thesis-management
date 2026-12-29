import { SmileySadIcon } from '@phosphor-icons/react'
import { buttonAttributes, EmptyState } from '@tumaet/ui-react'
import { Link } from 'react-router'
import classes from '@/core/ui/ui.module.css'

const NotFound = () => (
  <div className={classes.pageState}>
    <EmptyState
      variant='plain'
      icon={<SmileySadIcon />}
      title='Page not found'
      description='The address may be wrong, or you do not have access to this page.'
      actions={
        <Link to='/' {...buttonAttributes({ variant: 'outlined' })}>
          Go to the start page
        </Link>
      }
    />
  </div>
)

export default NotFound
