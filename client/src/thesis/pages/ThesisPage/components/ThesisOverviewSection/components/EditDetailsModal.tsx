import type { RefObject } from 'react'
import { useState } from 'react'
import { Button } from '@tumaet/ui-react'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { useForm } from '@/core/hooks/form'
import { ApiError } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import { Modal, ModalBody } from '@/core/ui/Modal'
import { TextField } from '@/core/ui/TextField'
import { RichTextField } from '@/core/ui/rich-text/RichTextField'
import { formatLanguage } from '@/core/utils/format'
import { getHtmlTextLength } from '@/core/utils/validation'
import {
  useLoadedThesisContext,
  useThesisUpdateAction,
} from '@/thesis/providers/ThesisProvider/hooks'
import type { IThesis } from '@/thesis/requests/responses/thesis'

const MAX_TITLE_LENGTH = 500
const MAX_TEXT_LENGTH = 2000

interface IEditDetailsModalProps {
  opened: boolean
  onClose: () => void
  finalFocus?: RefObject<HTMLElement | null>
}

/** Titles in all languages, abstract and additional information. */
const EditDetailsModal = ({ opened, onClose, finalFocus }: IEditDetailsModalProps) => (
  <Modal
    title='Edit details'
    opened={opened}
    onClose={onClose}
    finalFocus={finalFocus}
    size='large'
    closeOnOutsideClick={false}
  >
    <EditDetailsForm onClose={onClose} />
  </Modal>
)

const valuesOf = (thesis: IThesis) => ({
  titles: { ...thesis.metadata?.titles, [thesis.language]: thesis.title },
  abstractText: thesis.abstractText ?? '',
  infoText: thesis.infoText ?? '',
})

/** An abstract that was taken from the thesis can be too long already. It may stay, but not grow. */
const findTextProblem = (text: string, stored: string) =>
  getHtmlTextLength(text) > Math.max(MAX_TEXT_LENGTH, getHtmlTextLength(stored))
    ? `Use at most ${MAX_TEXT_LENGTH} characters.`
    : undefined

const EditDetailsForm = ({ onClose }: { onClose: () => void }) => {
  const { thesis } = useLoadedThesisContext()

  // Another change of the thesis while the dialog is open must not replace what somebody is writing
  const [initialValues] = useState(() => valuesOf(thesis))

  const { values, field, setValue, submitting, onSubmit } = useForm({
    initialValues,
    validate: ({ titles, abstractText, infoText }) => ({
      titles: titles[thesis.language]?.trim() ? undefined : 'Enter a title',
      abstractText: findTextProblem(abstractText, initialValues.abstractText),
      infoText: findTextProblem(infoText, initialValues.infoText),
    }),
  })
  const titlesField = field('titles')

  const [, save] = useThesisUpdateAction(
    async ({ titles, abstractText, infoText }: typeof initialValues) => {
      const response = await doRequest<IThesis>(`/v2/theses/${thesis.thesisId}/info`, {
        method: 'PUT',
        requiresAuth: true,
        data: {
          abstractText,
          infoText,
          primaryTitle: titles[thesis.language],
          secondaryTitles: titles,
        },
      })

      if (!response.ok) {
        throw new ApiError(response)
      }
      onClose()
      return response.data
    },
    'Details updated successfully',
  )

  // The title of the page comes first
  const languages = Object.keys(GLOBAL_CONFIG.languages).sort(
    (a, b) => Number(b === thesis.language) - Number(a === thesis.language),
  )

  return (
    <ModalBody
      onSubmit={onSubmit(save)}
      actions={
        <>
          <Button severity='secondary' variant='outlined' disabled={submitting} onClick={onClose}>
            Cancel
          </Button>
          <Button type='submit' loading={submitting}>
            Save details
          </Button>
        </>
      }
    >
      {languages.map((language) => {
        const isPrimary = language === thesis.language
        return (
          <TextField
            key={language}
            label={`${formatLanguage(language)} title`}
            required={isPrimary}
            maxLength={MAX_TITLE_LENGTH}
            value={values.titles[language] ?? ''}
            onChange={(title) => setValue('titles', { ...values.titles, [language]: title })}
            onBlur={titlesField.onBlur}
            error={isPrimary ? titlesField.error : undefined}
          />
        )
      })}
      <RichTextField label='Abstract' maxLength={MAX_TEXT_LENGTH} {...field('abstractText')} />
      <RichTextField
        label='Additional information'
        hint='Such as important links and repositories'
        maxLength={MAX_TEXT_LENGTH}
        {...field('infoText')}
      />
    </ModalBody>
  )
}

export default EditDetailsModal
