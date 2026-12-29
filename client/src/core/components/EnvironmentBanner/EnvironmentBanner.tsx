import { WarningIcon } from '@phosphor-icons/react'
import Banner, { BANNER_HEIGHT } from '@/core/components/Banner/Banner'
import type { Environment } from '@/core/config/types'
import { GLOBAL_CONFIG } from '@/core/config/global'

export const ENVIRONMENT_BANNER_HEIGHT = BANNER_HEIGHT

type NonProdEnvironment = Exclude<Environment, 'production'>

const toneByEnvironment = {
  staging: 'info',
  test: 'warning',
  dev: 'danger',
} as const satisfies Record<NonProdEnvironment, string>

export const labelByEnvironment: Record<NonProdEnvironment, string> = {
  staging: 'Staging',
  test: 'Test',
  dev: 'Development',
}

export const isEnvironmentBannerVisible = (): boolean => {
  const environment = GLOBAL_CONFIG.environment
  return Boolean(environment) && environment !== 'production'
}

const EnvironmentBanner = () => {
  if (!isEnvironmentBannerVisible()) {
    return null
  }

  const environment = GLOBAL_CONFIG.environment as NonProdEnvironment

  return (
    <Banner
      role='status'
      tone={toneByEnvironment[environment]}
      icon={<WarningIcon size={16} weight='bold' />}
    >
      {`${labelByEnvironment[environment]} environment — not for production use`}
    </Banner>
  )
}

export default EnvironmentBanner
