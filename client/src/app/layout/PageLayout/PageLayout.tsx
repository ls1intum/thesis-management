import type { CSSProperties, ReactNode } from 'react'
import EnvironmentBanner from '@/core/components/EnvironmentBanner/EnvironmentBanner'
import Footer from '@/core/components/Footer/Footer'
import MaintenanceBanner from '@/core/components/MaintenanceBanner/MaintenanceBanner'
import SaveBar from '@/core/components/SaveBar/SaveBar'
import ScrollToTop from '@/app/layout/ScrollToTop/ScrollToTop'
import { getHeaderHeight, HEADER_BAR_HEIGHT } from '@/app/layout/header-height'
import classes from './PageLayout.module.css'

interface IPageLayoutProps {
  header: ReactNode
  /** Shown next to the page on wide screens. */
  navigation?: ReactNode
  /** Keeps the lines of public pages short on very wide screens. */
  centered?: boolean
  children: ReactNode
}

/** Banners, header, navigation, page and footer. */
const PageLayout = (props: IPageLayoutProps) => {
  const { header, navigation, centered = false, children } = props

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
        <div className={classes.page}>
          <main className={`${classes.main} ${classes.width}`}>
            {children}
            <SaveBar />
          </main>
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
