import { useCallback, useEffect, useRef, useState } from 'react'

export type SaveState = 'unchanged' | 'saving' | 'saved' | 'failed'

/**
 * Saves changes by itself. There is only one request at a time, so an older one can never overwrite a newer one.
 * What changes in the meantime, or could not be saved, is part of the next request.
 */
export const useAutosave = <Values extends object>(
  save: (changes: Partial<Values>) => Promise<boolean>,
) => {
  const [state, setState] = useState<SaveState>('unchanged')

  const unsaved = useRef<Partial<Values>>(undefined)
  const isRunning = useRef(false)
  const timeout = useRef<ReturnType<typeof setTimeout>>(undefined)

  const latestSave = useRef(save)
  useEffect(() => {
    latestSave.current = save
  })

  const saveNow = useCallback(async () => {
    clearTimeout(timeout.current)
    if (isRunning.current) {
      return
    }

    isRunning.current = true
    while (unsaved.current) {
      const changes: Partial<Values> = unsaved.current
      unsaved.current = undefined
      setState('saving')

      if (!(await latestSave.current(changes))) {
        unsaved.current = Object.assign({}, changes, unsaved.current)
        setState('failed')
        break
      }
      setState('saved')
    }
    isRunning.current = false
  }, [])

  /** The delay starts anew with every change, such as while somebody types. */
  const change = useCallback(
    (changes: Partial<Values>, delay: number) => {
      unsaved.current = Object.assign({}, unsaved.current, changes)
      setState('saving')
      clearTimeout(timeout.current)
      timeout.current = setTimeout(() => void saveNow(), delay)
    },
    [saveNow],
  )

  useEffect(() => {
    // The last chance on phones, where a browser in the background may be closed without a notice
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void saveNow()
      }
    }
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (unsaved.current || isRunning.current) {
        void saveNow()
        event.preventDefault()
      }
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('beforeunload', onBeforeUnload)
      void saveNow()
    }
  }, [saveNow])

  return { state, change, saveNow }
}
