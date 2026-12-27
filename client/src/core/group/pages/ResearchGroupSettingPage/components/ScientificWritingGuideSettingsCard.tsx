import { Button } from '@tumaet/ui-react'
import groupClasses from '@/core/group/group.module.css'
import type { ISettingsCardProps } from '@/core/group/hooks/useSaveSettings'
import { useSaveSettings } from '@/core/group/hooks/useSaveSettings'
import { useStoredForm } from '@/core/group/hooks/useStoredForm'
import { Stack } from '@/core/ui/Stack'
import { TextField } from '@/core/ui/TextField'
import { showSimpleSuccess } from '@/core/utils/notification'
import { ResearchGroupSettingsCard } from './ResearchGroupSettingsCard'

const ScientificWritingGuideSettingsCard = ({ settings, onSaved }: ISettingsCardProps) => {
  const save = useSaveSettings()

  const form = useStoredForm(
    { link: settings.writingGuideSettings.scientificWritingGuideLink ?? '' },
    ({ link }) => ({
      link:
        link.trim() && !URL.canParse(link.trim())
          ? 'Enter a complete address, such as https://example.com/guide.'
          : undefined,
    }),
  )

  const submit = async ({ link }: { link: string }) => {
    const saved = await save({
      writingGuideSettings: { scientificWritingGuideLink: link.trim() || null },
    })

    if (saved) {
      onSaved({ writingGuideSettings: saved.writingGuideSettings })
      showSimpleSuccess('Writing guide saved.')
    }
  }

  return (
    <ResearchGroupSettingsCard title='Scientific writing guide'>
      <form noValidate onSubmit={(event) => void form.onSubmit(submit)(event)}>
        <Stack>
          <TextField
            label='Address of the writing guide'
            type='url'
            placeholder='https://example.com/writing-guide'
            hint='Students get a task on their dashboard that links to it. Without an address there is no such task.'
            {...form.field('link')}
          />
          <div className={groupClasses.actions}>
            <Button
              type='submit'
              variant='outlined'
              severity='secondary'
              disabled={!form.isDirty}
              loading={form.submitting}
            >
              Save writing guide
            </Button>
          </div>
        </Stack>
      </form>
    </ResearchGroupSettingsCard>
  )
}

export default ScientificWritingGuideSettingsCard
