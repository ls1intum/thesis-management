import { useId, useState } from 'react'
import { EyeIcon, NotePencilIcon } from '@phosphor-icons/react'
import { Button, Tag, buttonAttributes } from '@tumaet/ui-react'
import { Link, useParams } from 'react-router'
import type { IEmailTemplate } from '@/core/group/requests/responses/emailtemplate'
import { Row } from '@/core/ui/Row'
import EmailTemplatePreviewModal from './EmailTemplatePreviewModal'
import classes from './EmailTemplateSettings.module.css'

/** Template of the application, and the version of the research group if there is one. */
export interface ITemplateVersions {
  templateCase: string
  defaultTemplate?: IEmailTemplate
  groupTemplate?: IEmailTemplate
}

interface IEmailTemplateRowProps {
  versions: ITemplateVersions
  /** Why no email uses this template at the moment. It cannot be opened then. */
  unusedReason?: string
}

const EmailTemplateRow = ({ versions, unusedReason }: IEmailTemplateRowProps) => {
  const { templateCase, defaultTemplate, groupTemplate } = versions

  const titleId = useId()
  const [previewOpened, setPreviewOpened] = useState(false)
  const { researchGroupId } = useParams<{ researchGroupId: string }>()

  const activeTemplate = groupTemplate ?? defaultTemplate
  const namedTemplate = defaultTemplate ?? groupTemplate

  if (!activeTemplate || !namedTemplate) {
    return null
  }

  const subject = namedTemplate.subject || 'Email without a subject'
  const editPath = `/research-groups/${researchGroupId}/email-templates/${templateCase}/edit`

  return (
    <li aria-labelledby={titleId} className={classes.template}>
      <div className={classes.info}>
        <Row wrap>
          <h4 id={titleId}>{subject}</h4>
          {unusedReason ? (
            <Tag size='sm'>Disabled</Tag>
          ) : groupTemplate ? (
            <Tag size='sm' severity='info'>
              Customized
            </Tag>
          ) : (
            <Tag size='sm'>Default</Tag>
          )}
        </Row>
        <p className={classes.description}>{namedTemplate.description}</p>
        {unusedReason && <p className={classes.reason}>{unusedReason}</p>}
      </div>
      <Row>
        <Button
          size='small'
          variant='text'
          severity='secondary'
          icon={<EyeIcon />}
          aria-label={`Preview ${subject}`}
          disabled={Boolean(unusedReason)}
          onClick={() => setPreviewOpened(true)}
        >
          Preview
        </Button>
        {unusedReason ? (
          <Button
            size='small'
            variant='outlined'
            severity='secondary'
            icon={<NotePencilIcon />}
            aria-label={`Edit ${subject}`}
            disabled
          >
            Edit
          </Button>
        ) : (
          <Link
            to={editPath}
            aria-label={`Edit ${subject}`}
            {...buttonAttributes({ size: 'small', variant: 'outlined', severity: 'secondary' })}
          >
            <NotePencilIcon aria-hidden />
            Edit
          </Link>
        )}
      </Row>
      <EmailTemplatePreviewModal
        opened={previewOpened}
        onClose={() => setPreviewOpened(false)}
        template={activeTemplate}
        editPath={editPath}
      />
    </li>
  )
}

export default EmailTemplateRow
