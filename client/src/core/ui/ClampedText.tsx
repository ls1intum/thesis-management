import { useEffect, useRef, useState } from 'react'
import classes from './ClampedText.module.css'

/** Text of at most two lines. If it is longer, pressing it shows the rest. */
export const ClampedText = ({ children }: { children: string }) => {
  const element = useRef<HTMLSpanElement>(null)
  const [isLonger, setLonger] = useState(false)
  const [isOpen, setOpen] = useState(false)

  useEffect(() => {
    const measure = () => {
      const text = element.current
      // While all of it is shown, nobody can tell whether it would fit
      if (text && text.dataset.open === undefined) {
        setLonger(text.scrollHeight > text.clientHeight)
      }
    }

    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [children])

  const text = (
    <span ref={element} className={classes.text} data-open={isOpen || undefined}>
      {children}
    </span>
  )

  return isLonger ? (
    <button
      type='button'
      className={classes.button}
      aria-expanded={isOpen}
      onClick={() => setOpen(!isOpen)}
    >
      {text}
    </button>
  ) : (
    text
  )
}
