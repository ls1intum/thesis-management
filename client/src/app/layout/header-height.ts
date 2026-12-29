import {
  ENVIRONMENT_BANNER_HEIGHT,
  isEnvironmentBannerVisible,
} from '@/core/components/EnvironmentBanner/EnvironmentBanner'
import {
  isMaintenanceBannerVisible,
  MAINTENANCE_BANNER_HEIGHT,
} from '@/core/components/MaintenanceBanner/MaintenanceBanner'

export const HEADER_BAR_HEIGHT = 50

/** Height in pixels of what stays at the top of the window: banners and header. */
export const getHeaderHeight = () =>
  HEADER_BAR_HEIGHT +
  (isMaintenanceBannerVisible() ? MAINTENANCE_BANNER_HEIGHT : 0) +
  (isEnvironmentBannerVisible() ? ENVIRONMENT_BANNER_HEIGHT : 0)
