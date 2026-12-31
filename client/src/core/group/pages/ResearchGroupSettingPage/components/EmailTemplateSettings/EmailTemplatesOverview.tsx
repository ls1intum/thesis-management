import { useEffect, useMemo, useState } from 'react'
import { EmptyState, SearchField } from '@tumaet/ui-react'
import { useParams, useSearchParams } from 'react-router'
import type { IEmailTemplate } from '@/core/group/requests/responses/emailtemplate'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import { Loading } from '@/core/ui/Loading'
import { LoadingFailed } from '@/core/ui/LoadingFailed'
import { Section } from '@/core/ui/Section'
import { showSimpleError } from '@/core/utils/notification'
import type { ITemplateVersions } from './EmailTemplateRow'
import EmailTemplateRow from './EmailTemplateRow'
import classes from './EmailTemplateSettings.module.css'

interface IEmailTemplatesOverviewProps {
  includeApplicationDataInEmail?: boolean
  applicationDigestEnabled?: boolean
  presentationsEnabled?: boolean
}

const TEMPLATE_CASES_TO_FETCH: string[] = [
  'APPLICATION_CREATED_CHAIR',
  'APPLICATION_DIGEST',
  'THESIS_PRESENTATION_DRAFT_REMINDER',
  'THESIS_PRESENTATION_INVITATION_UPDATED',
  'THESIS_PRESENTATION_INVITATION',
  'THESIS_PRESENTATION_INVITATION_CANCELLED',
  'APPLICATION_REJECTED_TOPIC_REQUIREMENTS',
  'APPLICATION_REJECTED_TOPIC_OUTDATED',
  'APPLICATION_REJECTED',
  'APPLICATION_REJECTED_TITLE_NOT_INTERESTING',
  'APPLICATION_REJECTED_STUDENT_REQUIREMENTS',
  'APPLICATION_REJECTED_TOPIC_FILLED',
  'APPLICATION_ACCEPTED',
  'APPLICATION_ACCEPTED_NO_SUPERVISOR',
]

const CATEGORIES = [
  { title: 'New applications', prefix: 'APPLICATION_' },
  { title: 'Accepted applications', prefix: 'APPLICATION_ACCEPTED' },
  { title: 'Rejected applications', prefix: 'APPLICATION_REJECTED' },
  { title: 'Presentations', prefix: 'THESIS_PRESENTATION' },
  { title: 'Other', prefix: '' },
]

/** Title of the category with the longest prefix that fits. */
const categoryOf = (templateCase: string) =>
  CATEGORIES.filter(({ prefix }) => templateCase.startsWith(prefix)).sort(
    (a, b) => b.prefix.length - a.prefix.length,
  )[0].title

/** Why a template is not used with the research group's current settings, or undefined if it is used. */
const getUnusedTemplateReason = (
  templateCase: string,
  includeApplicationDataInEmail: boolean,
  applicationDigestEnabled: boolean,
) => {
  if (templateCase === 'APPLICATION_CREATED_CHAIR' && !includeApplicationDataInEmail) {
    return (
      'This template is not used while "Include personal details and attachments" is turned off. ' +
      'A minimal notification email is sent instead.'
    )
  }
  if (templateCase === 'APPLICATION_DIGEST' && !applicationDigestEnabled) {
    return 'This template is only used while "Send application digest" is turned on.'
  }
  return undefined
}

const groupVersions = (templates: IEmailTemplate[]) => {
  const versions = new Map<string, ITemplateVersions>()
  for (const template of templates) {
    const { templateCase } = template
    versions.set(templateCase, {
      ...versions.get(templateCase),
      templateCase,
      [template.researchGroup ? 'groupTemplate' : 'defaultTemplate']: template,
    })
  }
  return [...versions.values()]
}

const matches = (
  { templateCase, defaultTemplate, groupTemplate }: ITemplateVersions,
  key: string,
) =>
  [
    templateCase,
    categoryOf(templateCase),
    defaultTemplate?.subject,
    defaultTemplate?.description,
    groupTemplate?.subject,
  ].some((text) => text?.toLowerCase().includes(key))

const EmailTemplatesOverview = ({
  includeApplicationDataInEmail = true,
  applicationDigestEnabled = false,
  presentationsEnabled = true,
}: IEmailTemplatesOverviewProps) => {
  const { researchGroupId } = useParams<{ researchGroupId: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const [searchKey, setSearchKey] = useState(searchParams.get('search') ?? '')
  const [templates, setTemplates] = useState<ITemplateVersions[]>()
  const [failed, setFailed] = useState(false)
  const [attempts, setAttempts] = useState(0)

  useEffect(() => {
    if (!researchGroupId) {
      return
    }

    setFailed(false)
    return doRequest<PaginationResponse<IEmailTemplate>>(
      '/v2/email-templates',
      {
        method: 'GET',
        requiresAuth: true,
        params: {
          templateCases: TEMPLATE_CASES_TO_FETCH.join(','),
          page: 0,
          limit: -1,
          researchGroupId,
        },
      },
      (res) => {
        if (res.ok) {
          setTemplates(groupVersions(res.data.content ?? []))
        } else {
          setFailed(true)
          showSimpleError(getApiResponseErrorMessage(res))
        }
      },
    )
  }, [researchGroupId, attempts])

  const changeSearch = (text: string) => {
    setSearchKey(text)

    const params = new URLSearchParams(searchParams)
    if (text) {
      params.set('search', text)
    } else {
      params.delete('search')
    }
    setSearchParams(params, { replace: true })
  }

  const found = useMemo(() => {
    const key = searchKey.trim().toLowerCase()
    return templates
      ?.filter(
        ({ templateCase }) =>
          presentationsEnabled || !templateCase.startsWith('THESIS_PRESENTATION'),
      )
      .filter((versions) => !key || matches(versions, key))
  }, [templates, searchKey, presentationsEnabled])

  return (
    <Section title='Email templates' flush>
      <div className={classes.search}>
        <SearchField
          placeholder='Search email templates'
          value={searchKey}
          onValueChange={changeSearch}
        />
      </div>
      {failed && (
        <LoadingFailed
          title='The email templates could not be loaded'
          headingLevel={3}
          onRetry={() => setAttempts((count) => count + 1)}
        />
      )}
      {!found && !failed && <Loading>Loading email templates</Loading>}
      {found?.length === 0 && (
        <EmptyState variant='plain' headingLevel={3} title='No email templates found' />
      )}
      {found &&
        CATEGORIES.map(({ title }) => ({
          title,
          entries: found.filter(({ templateCase }) => categoryOf(templateCase) === title),
        }))
          .filter(({ entries }) => entries.length > 0)
          .map(({ title, entries }) => (
            <div key={title}>
              <h3 className={classes.category}>{title}</h3>
              <ul aria-label={title} className={classes.list}>
                {entries.map((versions) => (
                  <EmailTemplateRow
                    key={versions.templateCase}
                    versions={versions}
                    unusedReason={getUnusedTemplateReason(
                      versions.templateCase,
                      includeApplicationDataInEmail,
                      applicationDigestEnabled,
                    )}
                  />
                ))}
              </ul>
            </div>
          ))}
    </Section>
  )
}

export default EmailTemplatesOverview
