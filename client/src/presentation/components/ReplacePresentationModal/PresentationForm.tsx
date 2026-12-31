import type { ReactNode } from 'react'
import { Button } from '@tumaet/ui-react'
import { languageOptions } from '@/core/config/options'
import { useForm } from '@/core/hooks/form'
import { ApiError } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { DateField } from '@/core/ui/DateField'
import { Disclosure } from '@/core/ui/Disclosure'
import { ModalBody } from '@/core/ui/Modal'
import { RadioField } from '@/core/ui/RadioField'
import { SelectField } from '@/core/ui/SelectField'
import { TextField } from '@/core/ui/TextField'
import uiClasses from '@/core/ui/ui.module.css'
import { formatPresentationType, getDefaultLanguage } from '@/core/utils/format'
import { PlannedPresentations } from '@/presentation/components/ReplacePresentationModal/PlannedPresentations'
import type { Presentation } from '@/presentation/utils/presentation'
import { informedPeople } from '@/presentation/utils/presentation'
import { useThesisUpdateAction } from '@/thesis/providers/ThesisProvider/hooks'
import type { IThesis } from '@/thesis/requests/responses/thesis'

export interface IPresentationValues {
  type: string
  visibility: string
  location: string
  streamUrl: string
  language: string | null
  date: Date | null
}

const TYPES = ['INTERMEDIATE', 'FINAL'].map((value) => ({
  value,
  label: formatPresentationType(value),
}))

const VISIBILITIES = [
  {
    value: 'PUBLIC',
    label: 'Public',
    hint: 'Listed under Presentations. Everyone with the link can see date, place and abstract.',
  },
  {
    value: 'PRIVATE',
    label: 'Private',
    hint: 'Only shown on the page of the thesis.',
  },
]

/** The server does not accept longer texts. */
const MAX_LENGTH = 100

const validate = ({ location, streamUrl, language, date }: IPresentationValues) => ({
  date: date ? undefined : 'Choose the date and time.',
  location:
    !location.trim() && !streamUrl.trim()
      ? 'Enter a location or a stream link.'
      : location.length > MAX_LENGTH
        ? `Use at most ${MAX_LENGTH} characters.`
        : undefined,
  streamUrl:
    streamUrl.length > MAX_LENGTH ? `Use a link with at most ${MAX_LENGTH} characters.` : undefined,
  language: language ? undefined : 'Choose a language.',
})

interface IPresentationFormProps {
  /** Without it, the fields are left out: nobody can fill them in before the thesis is known. */
  thesisId: string | undefined
  /** Without it, a draft is created. */
  presentation?: Presentation
  onClose: () => void
  /** Called after the presentation was saved. */
  onSaved?: (values: IPresentationValues) => void
  /** Shown above the fields, such as the choice of the thesis. */
  children?: ReactNode
}

/** Content of a dialog that creates the draft of a presentation or changes a presentation. */
export const PresentationForm = (props: IPresentationFormProps) => {
  const { thesisId, presentation, onClose, onSaved, children } = props

  const form = useForm<IPresentationValues>({
    initialValues: {
      type: presentation?.type ?? 'INTERMEDIATE',
      visibility: presentation?.visibility ?? 'PUBLIC',
      location: presentation?.location ?? '',
      streamUrl: presentation?.streamUrl ?? '',
      language: presentation?.language ?? getDefaultLanguage(),
      date: presentation ? new Date(presentation.scheduledAt) : null,
    },
    validate,
  })

  const [saving, save] = useThesisUpdateAction(
    async (values: IPresentationValues) => {
      const { type, visibility, location, streamUrl, language, date } = values
      const response = await doRequest<IThesis>(
        presentation
          ? `/v2/theses/${presentation.thesisId}/presentations/${presentation.presentationId}`
          : `/v2/theses/${thesisId}/presentations`,
        {
          method: presentation ? 'PUT' : 'POST',
          requiresAuth: true,
          data: { type, visibility, location, streamUrl, language, date },
        },
      )

      if (!response.ok) {
        throw new ApiError(response)
      }

      onClose()
      onSaved?.(values)
      return response.data
    },
    presentation ? 'Presentation updated' : 'Presentation draft created',
  )

  const { visibility, date } = form.values
  const informed = presentation && informedPeople(presentation.state, visibility, date)

  return (
    <ModalBody
      unsaved={form.isDirty}
      submitting={saving}
      // Enter in the choice of the thesis must not submit what is not visible yet
      onSubmit={thesisId ? form.onSubmit((values) => save(values)) : () => undefined}
      actions={
        thesisId && (
          <Button type='submit' loading={saving}>
            {presentation ? 'Save changes' : 'Create draft'}
          </Button>
        )
      }
    >
      {children}
      {thesisId && (
        <>
          <p>
            {informed
              ? `${informed} get an email about your changes.`
              : 'Title and abstract of the thesis are shown with the presentation, so check that they are up to date.'}
          </p>
          <div className={uiClasses.fields}>
            <SelectField label='Type' required options={TYPES} {...form.field('type')} />
            <SelectField
              label='Language'
              required
              options={languageOptions()}
              placeholder='Choose a language'
              {...form.field('language')}
            />
          </div>
          <DateField label='Date and time' kind='dateTime' required {...form.field('date')} />
          <Disclosure title='Presentations that are already planned'>
            <PlannedPresentations />
          </Disclosure>
          <TextField
            label='Location'
            hint='Enter a location, a stream link or both.'
            {...form.field('location')}
          />
          <TextField
            label='Stream link'
            // Not `type='url'`: the browser would refuse stored links without a protocol
            inputMode='url'
            placeholder='https://'
            {...form.field('streamUrl')}
          />
          <RadioField
            label='Visibility'
            required
            options={VISIBILITIES}
            {...form.field('visibility')}
          />
        </>
      )}
    </ModalBody>
  )
}
