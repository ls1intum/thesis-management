import { Button } from '@tumaet/ui-react'
import {
  discardChanges,
  saveChanges,
  useLeaveWarning,
  useSaveBarState,
} from '@/core/hooks/save-bar'
import classes from './SaveBar.module.css'

/**
 * Appears at the bottom of the window while a form of the page has unsaved changes, see `useSaveBar`.
 * It draws attention to itself when somebody tries to leave the page.
 */
const SaveBar = () => {
  const { forms, dialogs, isSaving } = useSaveBarState()
  const isOpen = forms.size > 0

  // A dialog covers the bar and draws attention to itself
  const { element, isWarning, text } = useLeaveWarning<HTMLDivElement>(isOpen && dialogs.size === 0)

  return (
    <>
      {/* Screen readers only announce changes of an element that was there before */}
      <p role='status' className={classes.status}>
        {isOpen && text}
      </p>
      {/* It stays in the page to be able to slide away */}
      <div hidden={!isOpen} className={classes.dock}>
        <div
          ref={element}
          role='region'
          aria-label='Unsaved changes'
          data-warning={isWarning || undefined}
          className={classes.bar}
        >
          <p aria-hidden>{text}</p>
          <div className={classes.actions}>
            <Button severity='contrast' variant='text' disabled={isSaving} onClick={discardChanges}>
              Discard
            </Button>
            <Button loading={isSaving} onClick={() => void saveChanges()}>
              Save changes
            </Button>
          </div>
        </div>
      </div>
    </>
  )
}

export default SaveBar
