import { useEffect, useMemo, useState } from 'react'
import { ArrowClockwiseIcon, DownloadSimpleIcon, EnvelopeIcon } from '@phosphor-icons/react'
import { Button, Message } from '@tumaet/ui-react'
import { DependencyList } from '@/core/admin/pages/DependencyOverviewPage/components/DependencyList'
import {
  DependencySummary,
  UpdateMessage,
} from '@/core/admin/pages/DependencyOverviewPage/components/DependencySummary'
import type {
  ComponentSource,
  IDependency,
} from '@/core/admin/pages/DependencyOverviewPage/helpers'
import { buildComponentKey, downloadJson } from '@/core/admin/pages/DependencyOverviewPage/helpers'
import {
  fetchClientSbom,
  fetchCombinedSbom,
  fetchServerSbom,
  fetchVersionInfo,
  fetchVulnerabilities,
  refreshVulnerabilities,
  sendVulnerabilityEmail,
} from '@/core/admin/requests/dependencyOverview'
import type {
  ICombinedSbom,
  IComponentVulnerabilities,
  IThesisManagementVersion,
} from '@/core/admin/requests/responses/dependencyOverview'
import { usePageTitle } from '@/core/hooks/theme'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import { ActionMenu } from '@/core/ui/ActionMenu'
import { Loading } from '@/core/ui/Loading'
import { PageHeader } from '@/core/ui/PageHeader'
import { Section } from '@/core/ui/Section'
import { Stack } from '@/core/ui/Stack'
import { showSimpleError, showSimpleSuccess } from '@/core/utils/notification'

const SOURCES: ComponentSource[] = ['server', 'client']

const toDependencies = (
  sbom: ICombinedSbom | undefined,
  vulnerabilities: IComponentVulnerabilities | undefined,
): IDependency[] => {
  const known = new Map(
    (vulnerabilities?.vulnerabilities ?? []).map((entry) => [
      entry.componentKey,
      entry.vulnerabilities,
    ]),
  )

  return SOURCES.flatMap((source) =>
    (sbom?.[source]?.components ?? []).map((component) => {
      const componentKey = buildComponentKey(component, source)
      return {
        source,
        name: component.name ?? '',
        group: component.group ?? '',
        version: component.version ?? '',
        type: component.type ?? '',
        licenses: component.licenses ?? [],
        description: component.description ?? '',
        componentKey,
        vulnerabilities: known.get(componentKey) ?? [],
      }
    }),
  )
}

const DependencyOverviewPage = () => {
  usePageTitle('Dependencies')

  /** `undefined` while it is loading. */
  const [sbom, setSbom] = useState<ICombinedSbom | 'missing' | 'failed'>()
  const [vulnerabilities, setVulnerabilities] = useState<IComponentVulnerabilities>()
  const [version, setVersion] = useState<IThesisManagementVersion>()
  const [refreshing, setRefreshing] = useState(false)
  const [sendingEmail, setSendingEmail] = useState(false)

  useEffect(() => {
    // The server may have to ask OSV.dev and GitHub first, which takes several seconds. The list does not wait for that.
    let cancelled = false

    void (async () => {
      const response = await fetchCombinedSbom()
      if (cancelled) return
      if (response.ok) {
        setSbom(response.data)
      } else if (response.status === 404) {
        setSbom('missing')
      } else {
        setSbom('failed')
        showSimpleError(getApiResponseErrorMessage(response))
      }
    })()

    void (async () => {
      const response = await fetchVulnerabilities()
      if (cancelled) return
      if (response.ok) {
        setVulnerabilities(response.data)
      } else if (response.status !== 404) {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    })()

    void (async () => {
      const response = await fetchVersionInfo()
      if (!cancelled && response.ok) {
        setVersion(response.data)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [])

  const available = typeof sbom === 'object' ? sbom : undefined
  const dependencies = useMemo(
    () => toDependencies(available, vulnerabilities),
    [available, vulnerabilities],
  )

  const refresh = async () => {
    setRefreshing(true)
    try {
      const response = await refreshVulnerabilities()
      if (response.ok) {
        setVulnerabilities(response.data)
        showSimpleSuccess('Refreshed vulnerability data from OSV.dev')
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    } finally {
      setRefreshing(false)
    }
  }

  const sendEmail = async () => {
    setSendingEmail(true)
    try {
      const response = await sendVulnerabilityEmail()
      if (response.ok) {
        showSimpleSuccess('Vulnerability scan email sent to the configured admin address')
      } else {
        showSimpleError(
          // The server skipped the email and logged the reason
          response.status === 400
            ? 'No email was sent. Check the email settings of the server and its log.'
            : getApiResponseErrorMessage(response),
        )
      }
    } finally {
      setSendingEmail(false)
    }
  }

  const download = async (source: ComponentSource) => {
    const response = source === 'server' ? await fetchServerSbom() : await fetchClientSbom()
    if (response.ok) {
      downloadJson(`${source}-sbom.json`, response.data)
    } else {
      showSimpleError(getApiResponseErrorMessage(response))
    }
  }

  return (
    <Stack className='tumaet-ui-root'>
      <PageHeader
        title='Dependencies'
        meta={
          <p>
            All bundled server and client dependencies, with security advisories from{' '}
            <a href='https://osv.dev/' target='_blank' rel='noopener noreferrer'>
              osv.dev
            </a>
            .
          </p>
        }
        actions={
          sbom !== 'missing' && (
            <>
              <Button
                size='small'
                variant='outlined'
                severity='secondary'
                icon={<EnvelopeIcon />}
                loading={sendingEmail}
                onClick={() => void sendEmail()}
              >
                Send report by email
              </Button>
              <Button
                size='small'
                icon={<ArrowClockwiseIcon />}
                loading={refreshing}
                onClick={() => void refresh()}
              >
                Refresh vulnerabilities
              </Button>
              <ActionMenu
                label='More actions for the dependencies'
                actions={SOURCES.map(
                  (source) =>
                    available?.[source] && {
                      label: `Download ${source} SBOM`,
                      icon: <DownloadSimpleIcon />,
                      onSelect: () => void download(source),
                    },
                )}
              />
            </>
          )
        }
      />

      <UpdateMessage version={version} vulnerabilities={vulnerabilities} />

      {sbom === undefined && (
        <Section>
          <Loading>Loading dependencies</Loading>
        </Section>
      )}
      {sbom === 'missing' && (
        <Message severity='warn'>
          <strong>SBOM not bundled.</strong> The running build does not include a Software Bill of
          Materials, so its dependencies cannot be listed or checked. The build has to copy{' '}
          <code>server/sbom/bom.json</code> and <code>client/sbom/bom.json</code> into the jar with{' '}
          <code>processResources</code>.
        </Message>
      )}
      {sbom === 'failed' && (
        <Message severity='error'>
          The dependencies could not be loaded. Reload the page to try again.
        </Message>
      )}
      {available && (
        <>
          <DependencySummary dependencies={dependencies} vulnerabilities={vulnerabilities} />
          <DependencyList dependencies={dependencies} checked={vulnerabilities !== undefined} />
        </>
      )}
    </Stack>
  )
}

export default DependencyOverviewPage
