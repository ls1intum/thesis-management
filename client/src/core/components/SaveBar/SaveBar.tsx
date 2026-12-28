import { useEffect, useRef, useState } from 'react'
import { Button } from '@tumaet/ui-react'
import { discardChanges, saveChanges, useSaveBarState } from '@/core/hooks/save-bar'
import classes from './SaveBar.module.css'

const WARNING_DURATION = 2500

/**
 * Appears at the bottom of the window while a form of the page has unsaved changes, see `useSaveBar`.
 * It draws attention to itself when somebody tries to leave the page.
 */
const SaveBar = () => {
  const { forms, attemptsToLeave } = useSaveBarState()
  const isOpen = forms.size > 0
  const isSaving = [...forms.values()].some((form) => form.isSaving)

  const bar = useRef<HTMLDivElement>(null)
  const [seenAttempts, setSeenAttempts] = useState(attemptsToLeave)
  const isWarning = isOpen && attemptsToLeave !== seenAttempts

  useEffect(() => {
    if (!isWarning) {
      return undefined
    }

    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      bar.current?.animate(
        [0, -10, 10, -8, 8, -4, 0].map((x, index) => ({
          transform: `translateX(${x}px) scale(${index % 6 === 0 ? 1 : 1.015})`,
        })),
        { duration: 450, easing: 'ease-in-out' },
      )
    }

    const timer = window.setTimeout(() => setSeenAttempts(attemptsToLeave), WARNING_DURATION)
    return () => window.clearTimeout(timer)
  }, [isWarning, attemptsToLeave])

  const text = isWarning ? 'Save or discard your changes first.' : 'You have unsaved changes.'

  return (
    <>
      {/* Screen readers only announce changes of an element that was there before */}
      <p role='status' className={classes.status}>
        {isOpen && text}
      </p>
      {/* It stays in the page to be able to slide away */}
      <div hidden={!isOpen} className={classes.dock}>
        <div
          ref={bar}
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
