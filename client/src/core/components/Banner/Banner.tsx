import type { ReactNode } from 'react'
import classes from './Banner.module.css'

export const BANNER_HEIGHT = 28

interface IBannerProps {
  tone: 'info' | 'warning' | 'danger'
  icon: ReactNode
  /** `alert` is read out at once. */
  role: 'status' | 'alert'
  children: string
}

/** Line above the header that concerns the whole application. */
const Banner = ({ tone, icon, role, children }: IBannerProps) => (
  <div
    role={role}
    title={children}
    data-tone={tone}
    className={classes.banner}
    style={{ height: BANNER_HEIGHT }}
  >
    {icon}
    <span className={classes.text}>{children}</span>
  </div>
)

export default Banner
