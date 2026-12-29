import { useEffect, useState } from 'react'
import { Button, Message } from '@tumaet/ui-react'
import { useParams } from 'react-router'
import NotFound from '@/core/components/NotFound/NotFound'
import PageLoader from '@/core/components/PageLoader/PageLoader'
import { useStoredForm } from '@/core/group/hooks/useStoredForm'
import { useSaveBar } from '@/core/hooks/save-bar'
import type { IEmailTemplate } from '@/core/group/requests/responses/emailtemplate'
import { usePageTitle } from '@/core/hooks/theme'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { doRequest } from '@/core/requests/request'
import type { PaginationResponse } from '@/core/requests/responses/pagination'
import { BackLink } from '@/core/ui/BackLink'
import { Loading } from '@/core/ui/Loading'
import { LoadingFailed } from '@/core/ui/LoadingFailed'
import { PageHeader } from '@/core/ui/PageHeader'
import { Row } from '@/core/ui/Row'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { TextField } from '@/core/ui/TextField'
import uiClasses from '@/core/ui/ui.module.css'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'
import { EmailPreview } from './EmailPreview'
import classes from './EmailTemplateSettings.module.css'
import EmailTextEditor from './EmailTextEditor/EmailTextEditor'
import { useTemplateVariables } from './useTemplateVariables'

interface ITemplates {
  defaultTemplate?: IEmailTemplate
  /** Version of the research group, used instead of the default. */
  groupTemplate?: IEmailTemplate
}

const valuesOf = (template: IEmailTemplate | undefined) => ({
  subject: template?.subject ?? '',
  bodyHtml: template?.bodyHtml ?? '',
})

const EmailTemplateEditPage = () => {
  usePageTitle('Edit email template')

  const { researchGroupId, templateCase } = useParams<{
    researchGroupId: string
    templateCase: string
  }>()

  const [templates, setTemplates] = useState<ITemplates>()
  const [failed, setFailed] = useState(false)
  const [attempts, setAttempts] = useState(0)
  /** The template that the form was filled with. */
  const [source, setSource] = useState<IEmailTemplate>()

  const form = useStoredForm(valuesOf(source), ({ subject }) => ({
    subject: subject.trim() ? undefined : 'Enter a subject.',
  }))
  const { reset } = form

  useEffect(() => {
    if (!templateCase || !researchGroupId) {
      return
    }

    setTemplates(undefined)
    setFailed(false)
    return doRequest<PaginationResponse<IEmailTemplate>>(
      '/v2/email-templates',
      {
        method: 'GET',
        requiresAuth: true,
        params: {
          templateCases: templateCase,
          page: 0,
          limit: -1,
          researchGroupId,
        },
      },
      (res) => {
        if (res.ok) {
          const content = res.data.content ?? []
          const defaultTemplate = content.find((template) => !template.researchGroup)
          const groupTemplate = content.find((template) => template.researchGroup)

          setTemplates({ defaultTemplate, groupTemplate })
          setSource(groupTemplate ?? defaultTemplate)
          reset(valuesOf(groupTemplate ?? defaultTemplate))
        } else {
          setFailed(true)
          showSimpleError(getApiResponseErrorMessage(res))
        }
      },
    )
  }, [templateCase, researchGroupId, reset, attempts])

  const { defaultTemplate, groupTemplate } = templates ?? {}

  // Both versions have the same variables. The default one stays when the other one is created or deleted.
  const variables = useTemplateVariables((defaultTemplate ?? groupTemplate)?.id)

  const showTemplate = (template: IEmailTemplate | undefined) => {
    setSource(template)
    reset(valuesOf(template))
  }

  const showsDefault = source === defaultTemplate && !form.isDirty
  const showsSaved = source === (groupTemplate ?? defaultTemplate) && !form.isDirty

  const deleteGroupTemplate = async (template: IEmailTemplate) => {
    const response = await doRequest(`/v2/email-templates/${template.id}`, {
      method: 'DELETE',
      requiresAuth: true,
    })

    if (response.ok) {
      setTemplates({ defaultTemplate })
      showSimpleSuccess('Custom template deleted. Your research group uses the default template.')
    } else {
      showSimpleError(getApiResponseErrorMessage(response))
    }
  }

  const save = async ({ subject, bodyHtml }: { subject: string; bodyHtml: string }) => {
    if (!source) {
      return
    }
    if (showsDefault) {
      if (groupTemplate) {
        await deleteGroupTemplate(groupTemplate)
      }
      return
    }

    const response = await doRequest<IEmailTemplate>(
      source.researchGroup ? `/v2/email-templates/${source.id}` : '/v2/email-templates',
      {
        method: source.researchGroup ? 'PUT' : 'POST',
        requiresAuth: true,
        data: {
          researchGroupId: source.researchGroup?.id ?? researchGroupId,
          templateCase: source.templateCase,
          description: source.description,
          subject,
          bodyHtml,
          language: source.language,
        },
      },
    )

    if (response.ok) {
      setTemplates({ defaultTemplate, groupTemplate: response.data })
      setSource(response.data)
      form.reset(valuesOf(response.data))
      showSimpleSuccess('Email template saved')
    } else {
      showSimpleError(getApiResponseErrorMessage(response))
    }
  }

  // Going back to the default template is a change as well, although nobody typed anything
  const formProps = useSaveBar(
    {
      ...form,
      isDirty: Boolean(source) && !showsSaved,
      reset: () => showTemplate(groupTemplate ?? defaultTemplate),
    },
    save,
  )

  if (failed) {
    return (
      <div className={uiClasses.pageState}>
        <LoadingFailed
          title='The email template could not be loaded'
          onRetry={() => setAttempts((count) => count + 1)}
        />
      </div>
    )
  }

  if (!templates) {
    return <PageLoader />
  }

  if (!source) {
    return <NotFound />
  }

  return (
    <Stack className='tumaet-ui-root'>
      <Stack gap='sm'>
        <BackLink to={`/research-groups/${researchGroupId}?setting=email-templates`}>
          All email templates
        </BackLink>
        <PageHeader title='Edit email template' meta={source.description} />
      </Stack>
      <form noValidate {...formProps}>
        <Stack>
          {groupTemplate && showsDefault && (
            <Message severity='info'>
              This is the default template. When you save it, the version of your research group is
              deleted.
            </Message>
          )}
          <div className={classes.columns}>
            <Section title='Template'>
              <Stack>
                <TextField label='Subject' required {...form.field('subject')} />
                {variables ? (
                  <EmailTextEditor
                    value={form.values.bodyHtml}
                    onChange={form.field('bodyHtml').onChange}
                    variables={variables}
                  />
                ) : (
                  <Loading>Loading text</Loading>
                )}
              </Stack>
            </Section>
            <Section title='Preview'>
              <Stack>
                <p className={classes.description}>
                  The preview uses example data. Real values are filled in when emails are sent.
                </p>
                <p className={classes.subject}>
                  <span className={classes.subjectLabel}>Subject:</span>{' '}
                  {form.values.subject.trim() || '–'}
                </p>
                {variables && (
                  <EmailPreview bodyHtml={form.values.bodyHtml} variables={variables} />
                )}
              </Stack>
            </Section>
          </div>
          <Row>
            <Button
              variant='outlined'
              severity='secondary'
              disabled={!defaultTemplate || showsDefault}
              onClick={() => showTemplate(defaultTemplate)}
            >
              Reset to default
            </Button>
          </Row>
        </Stack>
      </form>
    </Stack>
  )
}

export default EmailTemplateEditPage
