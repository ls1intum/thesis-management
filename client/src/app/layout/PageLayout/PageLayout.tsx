import type { CSSProperties, ReactNode } from 'react'
import EnvironmentBanner from '@/core/components/EnvironmentBanner/EnvironmentBanner'
import Footer from '@/core/components/Footer/Footer'
import MaintenanceBanner from '@/core/components/MaintenanceBanner/MaintenanceBanner'
import ScrollToTop from '@/app/layout/ScrollToTop/ScrollToTop'
import { getHeaderHeight, HEADER_BAR_HEIGHT } from '@/app/layout/header-height'
import classes from './PageLayout.module.css'

interface IPageLayoutProps {
  header: ReactNode
  /** Shown next to the page on wide screens. */
  navigation?: ReactNode
  /** The page is as high as the window and scrolls its parts by itself. */
  fillWindow?: boolean
  /** Keeps the lines of public pages short on very wide screens. */
  centered?: boolean
  children: ReactNode
}

/** Banners, header, navigation, page and footer. */
const PageLayout = (props: IPageLayoutProps) => {
  const { header, navigation, fillWindow = false, centered = false, children } = props

  const heights = {
    '--header-height': `${getHeaderHeight()}px`,
    '--header-bar-height': `${HEADER_BAR_HEIGHT}px`,
  } as CSSProperties

  return (
    <div style={heights} data-centered={centered || undefined} className={classes.layout}>
      <header className={`tumaet-ui-root ${classes.header}`}>
        <MaintenanceBanner />
        <EnvironmentBanner />
        <div className={`${classes.headerBar} ${classes.width}`}>{header}</div>
      </header>

      <div className={classes.body}>
        {navigation}
        <div className={classes.page} data-fill-window={fillWindow || undefined}>
          <main className={`${classes.main} ${classes.width}`}>{children}</main>
          <footer className={`tumaet-ui-root ${classes.footer}`}>
            <div className={classes.width}>
              <Footer />
            </div>
          </footer>
        </div>
      </div>
      <ScrollToTop />
    </div>
  )
}

export default PageLayout
