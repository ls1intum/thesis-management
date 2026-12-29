import { useId, useRef, useState } from 'react'
import {
  CalendarBlankIcon,
  CalendarCheckIcon,
  MapPinIcon,
  NotePencilIcon,
  PencilSimpleIcon,
  TrashIcon,
  WebcamIcon,
} from '@phosphor-icons/react'
import { Button, Tag } from '@tumaet/ui-react'
import { Link } from 'react-router'
import { useUser } from '@/core/hooks/authentication'
import { ActionMenu } from '@/core/ui/ActionMenu'
import { Disclosure } from '@/core/ui/Disclosure'
import { PersonList } from '@/core/ui/PersonList'
import { RichText } from '@/core/ui/rich-text/RichText'
import {
  ensureAbsoluteLinkHref,
  formatDateTime,
  formatLanguage,
  formatPresentationState,
  formatPresentationType,
  formatThesisType,
  formatTime,
} from '@/core/utils/format'
import { DeletePresentationModal } from '@/presentation/components/DeletePresentationModal/DeletePresentationModal'
import { PresentationNoteModal } from '@/presentation/components/PresentationNoteModal/PresentationNoteModal'
import ReplacePresentationModal from '@/presentation/components/ReplacePresentationModal/ReplacePresentationModal'
import SchedulePresentationModal from '@/presentation/components/SchedulePresentationModal/SchedulePresentationModal'
import type { Presentation } from '@/presentation/utils/presentation'
import { presentationActions } from '@/presentation/utils/presentation'
import { useThesisAccess } from '@/thesis/providers/ThesisProvider/hooks'
import type { IPublishedThesis, IThesis } from '@/thesis/requests/responses/thesis'
import { isThesisPresentation } from '@/thesis/requests/responses/thesis'
import classes from './PresentationList.module.css'

interface IPresentationItemProps {
  presentation: Presentation
  thesis: IThesis | IPublishedThesis
  /** For a list of one day with presentations of many theses: names the thesis and only shows the time. */
  showThesis?: boolean
  /** Called after the presentation was changed or deleted. */
  onChange?: () => void
}

/** Presentation in a `PresentationList` with everything the user may do with it. */
export const PresentationItem = (props: IPresentationItemProps) => {
  const { presentation, thesis, showThesis = false, onChange } = props

  const user = useUser()
  const access = useThesisAccess(thesis)
  const [dialog, setDialog] = useState<'edit' | 'schedule' | 'note' | 'delete'>()
  const menuButton = useRef<HTMLButtonElement>(null)
  const titleId = useId()

  const { canSchedule, canEdit, canDelete, canWriteNote } = presentationActions(
    presentation,
    access,
    user?.userId,
  )
  const note = isThesisPresentation(presentation) ? presentation.presentationNoteHtml : undefined
  const type = `${formatPresentationType(presentation.type)} presentation`
  const title = showThesis ? thesis.title : type
  const language = formatLanguage(presentation.language)

  const dialogProps = (name: typeof dialog) => ({
    presentation,
    opened: dialog === name,
    onClose: () => setDialog(undefined),
    onChange,
    finalFocus: menuButton,
  })

  return (
    <li aria-labelledby={titleId} className={classes.item} data-clickable={showThesis || undefined}>
      <div className={classes.content}>
        <div className={classes.heading}>
          <h3 id={titleId} className={classes.title}>
            {showThesis ? (
              <Link to={`/presentations/${presentation.presentationId}`}>{title}</Link>
            ) : (
              title
            )}
          </h3>
          <Tag size='sm' severity={presentation.state === 'SCHEDULED' ? 'success' : 'secondary'}>
            {formatPresentationState(presentation.state)}
          </Tag>
          {presentation.visibility === 'PRIVATE' && (
            <Tag size='sm' severity='secondary'>
              Private
            </Tag>
          )}
        </div>
        <p className={classes.details}>
          {(showThesis ? [type, formatThesisType(thesis.type), language] : [language])
            .filter(Boolean)
            .join(' · ')}
        </p>
        <div className={classes.facts}>
          <span className={classes.fact}>
            <CalendarBlankIcon aria-hidden />
            {showThesis
              ? formatTime(presentation.scheduledAt)
              : formatDateTime(presentation.scheduledAt)}
          </span>
          {presentation.location && (
            <span className={classes.fact}>
              <MapPinIcon aria-hidden />
              {presentation.location}
            </span>
          )}
          {presentation.streamUrl && (
            <span className={classes.fact}>
              <WebcamIcon aria-hidden />
              <a
                href={ensureAbsoluteLinkHref(presentation.streamUrl)}
                target='_blank'
                rel='noopener noreferrer'
                title={presentation.streamUrl}
              >
                Join online
              </a>
            </span>
          )}
        </div>
        {showThesis && <PersonList users={thesis.students ?? []} />}
        {note && (
          <Disclosure title='Presentation note'>
            <RichText value={note} />
          </Disclosure>
        )}
      </div>
      <div className={classes.actions}>
        {canSchedule && (
          <Button
            size='small'
            variant='outlined'
            icon={<CalendarCheckIcon />}
            onClick={() => setDialog('schedule')}
          >
            Schedule presentation
          </Button>
        )}
        <ActionMenu
          label={`More actions for ${title}`}
          buttonRef={menuButton}
          actions={[
            canEdit && {
              label: 'Edit presentation',
              icon: <PencilSimpleIcon />,
              onSelect: () => setDialog('edit'),
            },
            canWriteNote && {
              label: note ? 'Edit note' : 'Add note',
              icon: <NotePencilIcon />,
              onSelect: () => setDialog('note'),
            },
            canDelete && {
              label: 'Delete presentation',
              icon: <TrashIcon />,
              danger: true,
              onSelect: () => setDialog('delete'),
            },
          ]}
        />
      </div>
      <ReplacePresentationModal thesis={thesis} {...dialogProps('edit')} />
      <SchedulePresentationModal {...dialogProps('schedule')} />
      <PresentationNoteModal note={note ?? ''} {...dialogProps('note')} />
      <DeletePresentationModal hasNote={Boolean(note)} {...dialogProps('delete')} />
    </li>
  )
}
