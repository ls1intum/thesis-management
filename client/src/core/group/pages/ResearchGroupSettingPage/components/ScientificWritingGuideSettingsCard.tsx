import type { ISettingsCardProps } from '@/core/group/hooks/useSaveSettings'
import { useSaveSettings } from '@/core/group/hooks/useSaveSettings'
import { useStoredForm } from '@/core/group/hooks/useStoredForm'
import type { IResearchGroupSettingsWritingGuide } from '@/core/group/requests/responses/researchGroupSettings'
import { useSaveBar } from '@/core/hooks/save-bar'
import { TextField } from '@/core/ui/TextField'
import { showSimpleSuccess } from '@/core/utils/notification'
import { ResearchGroupSettingsCard } from './ResearchGroupSettingsCard'

const valuesOf = ({ scientificWritingGuideLink }: IResearchGroupSettingsWritingGuide) => ({
  link: scientificWritingGuideLink ?? '',
})

const ScientificWritingGuideSettingsCard = ({ settings, onSaved }: ISettingsCardProps) => {
  const save = useSaveSettings()

  const form = useStoredForm(valuesOf(settings.writingGuideSettings), ({ link }) => ({
    link:
      link.trim() && !URL.canParse(link.trim())
        ? 'Enter a complete address, such as https://example.com/guide.'
        : undefined,
  }))

  const submit = async ({ link }: { link: string }) => {
    const saved = await save({
      writingGuideSettings: { scientificWritingGuideLink: link.trim() || null },
    })

    if (saved) {
      onSaved({ writingGuideSettings: saved.writingGuideSettings })
      // Also removes spaces around the address, which leave the stored one as it was
      form.reset(valuesOf(saved.writingGuideSettings))
      showSimpleSuccess('Writing guide saved.')
    }
  }

  const formProps = useSaveBar(form, submit)

  return (
    <ResearchGroupSettingsCard title='Scientific writing guide'>
      <form noValidate {...formProps}>
        <TextField
          label='Address of the writing guide'
          type='url'
          placeholder='https://example.com/writing-guide'
          hint='Students get a task on their dashboard that links to it. Without an address there is no such task.'
          {...form.field('link')}
        />
      </form>
    </ResearchGroupSettingsCard>
  )
}

export default ScientificWritingGuideSettingsCard
