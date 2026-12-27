import { ProgressSpinner } from '@tumaet/ui-react'
import classes from '@/core/ui/ui.module.css'

const PageLoader = () => (
  <div className={classes.pageState}>
    <ProgressSpinner aria-label='Loading' />
  </div>
)

export default PageLoader
