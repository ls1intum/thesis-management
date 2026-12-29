import type { ReactNode } from 'react'
import groupClasses from '@/core/group/group.module.css'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'

interface IResearchGroupSettingsCardProps {
  title: string
  /** What the setting changes. */
  subtle?: string
  children: ReactNode
}

/** One setting of a research group. */
export const ResearchGroupSettingsCard = (props: IResearchGroupSettingsCardProps) => {
  const { title, subtle, children } = props

  return (
    <Section title={title}>
      <Stack>
        {subtle && <p className={groupClasses.hint}>{subtle}</p>}
        {children}
      </Stack>
    </Section>
  )
}
