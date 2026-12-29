import { WrenchIcon } from '@phosphor-icons/react'
import Banner, { BANNER_HEIGHT } from '@/core/components/Banner/Banner'
import { GLOBAL_CONFIG } from '@/core/config/global'

export const MAINTENANCE_BANNER_HEIGHT = BANNER_HEIGHT

// Shown on every page when the MAINTENANCE_MESSAGE runtime environment
// variable is set, e.g. while a security update is being rolled out.
const getMaintenanceMessage = (): string => GLOBAL_CONFIG.maintenance_message?.trim() ?? ''

export const isMaintenanceBannerVisible = (): boolean => getMaintenanceMessage().length > 0

const MaintenanceBanner = () => {
  const message = getMaintenanceMessage()

  if (!message) {
    return null
  }

  return (
    <Banner role='alert' tone='warning' icon={<WrenchIcon size={16} weight='bold' />}>
      {message}
    </Banner>
  )
}

export default MaintenanceBanner
