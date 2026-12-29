import type { RefObject } from 'react'
import { Button, Message } from '@tumaet/ui-react'
import { languageOptions } from '@/core/config/options'
import { useForm } from '@/core/hooks/form'
import { ApiError } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { DateField } from '@/core/ui/DateField'
import { Disclosure } from '@/core/ui/Disclosure'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { RadioField } from '@/core/ui/RadioField'
import { SelectField } from '@/core/ui/SelectField'
import { TextField } from '@/core/ui/TextField'
import uiClasses from '@/core/ui/ui.module.css'
import { formatPresentationType, getDefaultLanguage } from '@/core/utils/format'
import { PlannedPresentations } from '@/presentation/components/ReplacePresentationModal/PlannedPresentations'
import type { Presentation } from '@/presentation/utils/presentation'
import { informedPeople } from '@/presentation/utils/presentation'
import { useThesisUpdateAction } from '@/thesis/providers/ThesisProvider/hooks'
import type { IPublishedThesis, IThesis } from '@/thesis/requests/responses/thesis'

interface IReplacePresentationModalProps {
  opened: boolean
  onClose: () => void
  thesis: IPublishedThesis | IThesis
  /** Without it, a draft is created. */
  presentation?: Presentation
  /** Called after the presentation was saved. */
  onChange?: () => void
  finalFocus?: RefObject<HTMLElement | null>
}

interface IFormValues {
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

const validate = ({ location, streamUrl, language, date }: IFormValues) => ({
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

/** Creates the draft of a presentation or changes a presentation. */
const ReplacePresentationModal = (props: IReplacePresentationModalProps) => {
  const { thesis, presentation, opened, onClose, finalFocus } = props

  return (
    <Modal
      title={presentation ? 'Edit presentation' : 'Create presentation draft'}
      size='medium'
      opened={opened}
      onClose={onClose}
      finalFocus={finalFocus}
      closeOnOutsideClick={false}
    >
      {thesis.abstractText ? (
        <PresentationForm {...props} />
      ) : (
        <ModalBody
          actions={
            <Button severity='secondary' variant='outlined' onClick={onClose}>
              Close
            </Button>
          }
        >
          <Message severity='warn'>
            The thesis has no abstract yet. Add one to the thesis first, because it is part of the
            invitation to the presentation.
          </Message>
        </ModalBody>
      )}
    </Modal>
  )
}

const PresentationForm = (props: IReplacePresentationModalProps) => {
  const { thesis, presentation, onClose, onChange } = props

  const form = useForm<IFormValues>({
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
    async ({ type, visibility, location, streamUrl, language, date }: IFormValues) => {
      const response = await doRequest<IThesis>(
        presentation
          ? `/v2/theses/${presentation.thesisId}/presentations/${presentation.presentationId}`
          : `/v2/theses/${thesis.thesisId}/presentations`,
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
      onChange?.()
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
      onSubmit={form.onSubmit((values) => save(values))}
      actions={
        <Button type='submit' loading={saving}>
          {presentation ? 'Save changes' : 'Create draft'}
        </Button>
      }
    >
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
    </ModalBody>
  )
}

export default ReplacePresentationModal
