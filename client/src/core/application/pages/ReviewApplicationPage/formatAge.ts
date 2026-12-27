import { startOfDay } from '@/core/utils/date'

const DAY = 24 * 60 * 60 * 1000

/** How long ago something happened, such as "3 days ago". The older, the coarser. */
export const formatAge = (date: string, now = new Date()) => {
  const days = Math.round((startOfDay(now).getTime() - startOfDay(new Date(date)).getTime()) / DAY)

  if (days <= 0) {
    return 'Today'
  }
  if (days === 1) {
    return 'Yesterday'
  }
  if (days < 14) {
    return `${days} days ago`
  }
  if (days < 61) {
    return `${Math.floor(days / 7)} weeks ago`
  }
  if (days < 730) {
    return `${Math.floor(days / 30.44)} months ago`
  }
  return `${Math.floor(days / 365)} years ago`
}
