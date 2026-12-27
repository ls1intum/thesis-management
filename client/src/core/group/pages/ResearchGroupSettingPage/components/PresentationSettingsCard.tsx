import { useEffect, useRef, useState } from 'react'
import type { ISettingsCardProps } from '@/core/group/hooks/useSaveSettings'
import { useSaveSettings } from '@/core/group/hooks/useSaveSettings'
import { findNumberProblem } from '@/core/group/utils/validation'
import { useDebounced } from '@/core/hooks/debounce'
import { NumberField } from '@/core/ui/NumberField'
import { showSimpleSuccess } from '@/core/utils/notification'
import { ResearchGroupSettingsCard } from './ResearchGroupSettingsCard'

const MIN_MINUTES = 2
const TYPING_PAUSE = 500

/** Usual length of a presentation. It is saved shortly after the last change. */
const PresentationSettingsCard = ({ settings, onSaved }: ISettingsCardProps) => {
  const save = useSaveSettings()
  const stored = settings.presentationSettings.presentationSlotDuration

  const [duration, setDuration] = useState<number | null>(stored)
  const settled = useDebounced(duration, TYPING_PAUSE)
  const problem = findNumberProblem(settled, MIN_MINUTES)

  const [isSaving, setIsSaving] = useState(false)
  const lastSent = useRef<number>(undefined)

  useEffect(() => {
    if (settled === stored) {
      lastSent.current = undefined
      return
    }
    // One request at a time, so that the last value wins. A value that failed is not sent again on its own.
    if (isSaving || problem || settled === null || settled === lastSent.current) {
      return
    }

    lastSent.current = settled
    setIsSaving(true)
    void save({ presentationSettings: { presentationSlotDuration: settled } }).then((saved) => {
      setIsSaving(false)
      if (saved) {
        onSaved({ presentationSettings: saved.presentationSettings })
        showSimpleSuccess('Length of presentations saved.')
      } else {
        setDuration((current) => (current === settled ? stored : current))
      }
    })
  }, [settled, stored, problem, isSaving, save, onSaved])

  return (
    <ResearchGroupSettingsCard title='Presentations'>
      <NumberField
        label='Usual length of a presentation in minutes'
        hint='Suggested for every new presentation slot of this group. Changes are saved on their own.'
        required
        value={duration}
        onChange={setDuration}
        error={problem}
      />
    </ResearchGroupSettingsCard>
  )
}

export default PresentationSettingsCard
