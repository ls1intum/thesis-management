import { InfoIcon, ShieldWarningIcon } from '@phosphor-icons/react'
import { Message, Tag } from '@tumaet/ui-react'
import classes from '@/core/admin/pages/DependencyOverviewPage/DependencyOverviewPage.module.css'
import type { IDependency } from '@/core/admin/pages/DependencyOverviewPage/helpers'
import { SEVERITY_TAG } from '@/core/admin/pages/DependencyOverviewPage/helpers'
import type {
  IComponentVulnerabilities,
  IThesisManagementVersion,
} from '@/core/admin/requests/responses/dependencyOverview'
import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import { Section } from '@/core/ui/Section'
import uiClasses from '@/core/ui/ui.module.css'
import { formatDateTime } from '@/core/utils/format'

interface IUpdateMessageProps {
  version: IThesisManagementVersion | undefined
  vulnerabilities: IComponentVulnerabilities | undefined
}

/** Says that there is a newer version of the application, more urgently if this one has vulnerabilities. */
export const UpdateMessage = ({ version, vulnerabilities }: IUpdateMessageProps) => {
  if (!version?.updateAvailable) {
    return null
  }

  const isCritical = (vulnerabilities?.criticalCount ?? 0) > 0
  const isUrgent = isCritical || (vulnerabilities?.highCount ?? 0) > 0

  return (
    <Message
      severity={isCritical ? 'error' : isUrgent ? 'warn' : 'info'}
      icon={isUrgent ? <ShieldWarningIcon /> : <InfoIcon />}
    >
      Update available: version <strong>{version.latestVersion}</strong>. This server runs version{' '}
      <strong>{version.currentVersion}</strong>.{' '}
      {isUrgent && 'It has high or critical vulnerabilities, so an update is recommended. '}
      {version.releaseUrl && (
        <a href={version.releaseUrl} target='_blank' rel='noopener noreferrer'>
          View release notes
        </a>
      )}
    </Message>
  )
}

interface IDependencySummaryProps {
  dependencies: IDependency[]
  /** `undefined` while nobody knows. */
  vulnerabilities: IComponentVulnerabilities | undefined
}

export const DependencySummary = ({ dependencies, vulnerabilities }: IDependencySummaryProps) => {
  const serverCount = dependencies.filter(({ source }) => source === 'server').length

  return (
    <Section title='Summary'>
      <div className={uiClasses.fields}>
        <Fact label='Total components' value={dependencies.length} />
        <Fact label='Server' value={serverCount} />
        <Fact label='Client' value={dependencies.length - serverCount} />
        {vulnerabilities ? (
          <LabeledItem label='Vulnerabilities' value={<Counts {...vulnerabilities} />} />
        ) : (
          <LabeledItem label='Vulnerabilities' value='Not checked yet' />
        )}
        {vulnerabilities?.lastChecked && (
          <LabeledItem label='Last checked' value={formatDateTime(vulnerabilities.lastChecked)} />
        )}
      </div>
    </Section>
  )
}

const Fact = ({ label, value }: { label: string; value: number }) => (
  <LabeledItem label={label} value={<span className={classes.number}>{value}</span>} />
)

const Counts = (vulnerabilities: IComponentVulnerabilities) => {
  const counts = [
    { severity: 'CRITICAL', label: 'Critical', count: vulnerabilities.criticalCount },
    { severity: 'HIGH', label: 'High', count: vulnerabilities.highCount },
    { severity: 'MEDIUM', label: 'Medium', count: vulnerabilities.mediumCount },
    { severity: 'LOW', label: 'Low', count: vulnerabilities.lowCount },
  ] as const

  return (
    <span className={classes.tags}>
      <span className={classes.number}>{vulnerabilities.totalVulnerabilities}</span>
      {counts.map(
        ({ severity, label, count }) =>
          count > 0 && (
            <Tag key={severity} size='sm' severity={SEVERITY_TAG[severity]}>
              {`${label} ${count}`}
            </Tag>
          ),
      )}
    </span>
  )
}
