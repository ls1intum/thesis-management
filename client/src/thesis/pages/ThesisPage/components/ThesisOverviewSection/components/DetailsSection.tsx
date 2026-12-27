import { useRef, useState } from 'react'
import { PencilSimpleIcon } from '@phosphor-icons/react'
import { Button } from '@tumaet/ui-react'
import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import { GLOBAL_CONFIG } from '@/core/config/global'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { RichText } from '@/core/ui/rich-text/RichText'
import { formatLanguage } from '@/core/utils/format'
import { getHtmlTextLength } from '@/core/utils/validation'
import { useLoadedThesisContext } from '@/thesis/providers/ThesisProvider/hooks'
import { isThesisClosed } from '@/thesis/utils/thesis'
import classes from '../ThesisOverviewSection.module.css'
import AbstractSuggestionModal from './AbstractSuggestionModal/AbstractSuggestionModal'
import EditDetailsModal from './EditDetailsModal'

/** Longer texts are shortened until somebody wants to read them. */
const SHORT_TEXT_LENGTH = 300

/** Titles, abstract and other texts of the thesis. */
const DetailsSection = () => {
  const { thesis, access } = useLoadedThesisContext()

  const [isEditing, setIsEditing] = useState(false)
  const editButton = useRef<HTMLButtonElement>(null)

  const canEdit = access.student && !isThesisClosed(thesis) && !thesis.anonymizedAt
  const otherLanguages = Object.keys(GLOBAL_CONFIG.languages).filter(
    (language) => language !== thesis.language,
  )
  const keywords = thesis.keywords ?? []

  return (
    <Section
      title='Details'
      actions={
        canEdit && (
          <Button
            ref={editButton}
            size='small'
            variant='text'
            icon={<PencilSimpleIcon />}
            aria-label='Edit details'
            onClick={() => setIsEditing(true)}
          >
            Edit
          </Button>
        )
      }
    >
      <Stack>
        {otherLanguages.map((language) => {
          const title = thesis.metadata?.titles?.[language]
          return (
            <LabeledItem
              key={language}
              label={`${formatLanguage(language)} title`}
              value={title || <span className={classes.muted}>Not set</span>}
              copyText={title}
            />
          )
        })}
        <LabeledItem label='Language' value={formatLanguage(thesis.language)} />
        {thesis.studyProgram && (
          <LabeledItem label='Study program' value={thesis.studyProgram.name} />
        )}
        {keywords.length > 0 && <LabeledItem label='Keywords' value={keywords.join(', ')} />}
        <LabeledItem
          label='Abstract'
          value={
            <ShortenedText key={thesis.abstractText} label='abstract' value={thesis.abstractText} />
          }
        />
        <LabeledItem
          label='Additional information'
          value={
            <ShortenedText
              key={thesis.infoText}
              label='additional information'
              value={thesis.infoText}
            />
          }
        />
      </Stack>
      {canEdit && (
        <>
          <EditDetailsModal
            opened={isEditing}
            onClose={() => setIsEditing(false)}
            finalFocus={editButton}
          />
          <AbstractSuggestionModal enabled={!isEditing} />
        </>
      )}
    </Section>
  )
}

const ShortenedText = ({ label, value }: { label: string; value: string | undefined }) => {
  const [isOpen, setIsOpen] = useState(false)

  if (!value) {
    return <span className={classes.muted}>Not added yet</span>
  }

  const isLong = getHtmlTextLength(value) > SHORT_TEXT_LENGTH

  return (
    <div className={classes.text}>
      <div data-shortened={(isLong && !isOpen) || undefined}>
        <RichText value={value} />
      </div>
      {isLong && (
        <Button
          size='small'
          variant='text'
          severity='secondary'
          aria-expanded={isOpen}
          aria-label={`${isOpen ? 'Show less' : 'Show more'} of the ${label}`}
          onClick={() => setIsOpen(!isOpen)}
        >
          {isOpen ? 'Show less' : 'Show more'}
        </Button>
      )}
    </div>
  )
}

export default DetailsSection
