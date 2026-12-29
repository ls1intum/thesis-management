import type { TagSeverity } from '@tumaet/ui-react'
import type {
  ISbomComponent,
  IVulnerability,
  VulnerabilitySeverity,
} from '@/core/admin/requests/responses/dependencyOverview'

export type ComponentSource = 'server' | 'client'
export type SourceFilter = 'all' | ComponentSource

export const SEVERITY_RANK: Record<VulnerabilitySeverity, number> = {
  CRITICAL: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
  UNKNOWN: 0,
}

/**
 * Build a stable lookup key for a component. Prefers the purl; falls back to a
 * synthetic key matching the one the server emits so the two sides can join.
 */
export function buildComponentKey(component: ISbomComponent, source: ComponentSource): string {
  if (component.purl) {
    return component.purl
  }
  const ecosystem = source === 'server' ? 'Maven' : 'npm'
  return `${ecosystem}:${component.group ?? ''}/${component.name ?? ''}@${component.version ?? ''}`
}

/** Look of the tag of a severity. The tag also names the severity. */
export const SEVERITY_TAG: Record<VulnerabilitySeverity, TagSeverity> = {
  CRITICAL: 'danger',
  HIGH: 'danger',
  MEDIUM: 'warn',
  LOW: 'info',
  UNKNOWN: 'secondary',
}

/**
 * The highest severity across a vulnerability list, or null if the list is empty.
 */
export function highestSeverity(vulns: IVulnerability[]): VulnerabilitySeverity | null {
  if (vulns.length === 0) {
    return null
  }
  return vulns.reduce<VulnerabilitySeverity>(
    (acc, v) => (SEVERITY_RANK[v.severity] > SEVERITY_RANK[acc] ? v.severity : acc),
    'UNKNOWN',
  )
}

/**
 * Trigger a browser download of `data` serialized as pretty-printed JSON.
 * Exported separately so the page component can stay lean and so the logic can be
 * unit-tested without a full DOM render.
 */
export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/** Row of the table: a component of one of the two parts with what is known about its security. */
export interface IDependency {
  source: ComponentSource
  name: string
  group: string
  version: string
  type: string
  licenses: string[]
  description: string
  componentKey: string
  vulnerabilities: IVulnerability[]
}

/** Compares two dependencies by a column. The most dangerous one comes last. */
export function compareDependencies(a: IDependency, b: IDependency, column: string): number {
  switch (column) {
    case 'vulnerabilities': {
      const rank = ({ vulnerabilities }: IDependency) =>
        SEVERITY_RANK[highestSeverity(vulnerabilities) ?? 'UNKNOWN']
      return rank(a) - rank(b) || a.vulnerabilities.length - b.vulnerabilities.length
    }
    case 'group':
      return compareText(a.group, b.group)
    case 'version':
      return compareText(a.version, b.version)
    default:
      return compareText(a.name, b.name)
  }
}

const compareText = (a: string, b: string) =>
  a.toLowerCase().localeCompare(b.toLowerCase(), undefined, { numeric: true })
