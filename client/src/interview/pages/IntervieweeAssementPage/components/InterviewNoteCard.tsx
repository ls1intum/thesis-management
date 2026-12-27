import { Card, Group, Stack, Title, Text } from '@mantine/core'
import { RichTextField } from '@/core/ui/rich-text/RichTextField'
import { useEffect } from 'react'
import { useIsSmallerBreakpoint } from '@/core/hooks/theme'
import { useForm } from '@mantine/form'
import { useDebouncedValue } from '@mantine/hooks'
import { CheckCircleIcon, WarningCircleIcon } from '@phosphor-icons/react/dist/ssr'

interface IInterviewNoteCardProps {
  interviewNote: string | null
  onInterviewNoteChange?: (newNote: string) => void
}

interface IInterviewNoteForm {
  interviewNote: string
}

const InterviewNoteCard = ({ interviewNote, onInterviewNoteChange }: IInterviewNoteCardProps) => {
  const isSmaller = useIsSmallerBreakpoint('sm')

  const form = useForm<IInterviewNoteForm>({
    mode: 'controlled',
    initialValues: {
      interviewNote: interviewNote ?? '',
    },
  })

  useEffect(() => {
    form.setValues({ interviewNote: interviewNote ?? '' })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- form is stable; including it would loop on every form value change
  }, [interviewNote])

  const [debouncedInterviewNote] = useDebouncedValue(form.values.interviewNote, 1000)

  useEffect(() => {
    if (onInterviewNoteChange) {
      onInterviewNoteChange(debouncedInterviewNote)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onInterviewNoteChange is recreated by parent each render; only re-run on debounced value change
  }, [debouncedInterviewNote])

  const changesSaved = debouncedInterviewNote === form.values.interviewNote

  return (
    <Card withBorder radius='md' h={'100%'} flex={1}>
      <Stack h={'100%'}>
        <Group align='center'>
          <Title order={4} flex={1}>
            Interview Note
          </Title>
          <Group gap={'0.25rem'} align='center' justify='center'>
            {changesSaved ? (
              <CheckCircleIcon color='green' size={20} />
            ) : (
              <WarningCircleIcon color='orange' size={20} />
            )}
            <Text size='sm' c={changesSaved ? 'green' : 'orange'} pt={'1px'}>
              {changesSaved ? 'Saved' : 'Unsaved Changes'}
            </Text>
          </Group>
        </Group>
        <RichTextField
          label='Interview note'
          hideLabel

          minHeight={isSmaller ? '30vh' : '50vh'}
          {...form.getInputProps('interviewNote')}
          value={form.values.interviewNote}
        />
      </Stack>
    </Card>
  )
}

export default InterviewNoteCard
