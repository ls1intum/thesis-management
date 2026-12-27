import type { PropsWithChildren } from 'react'
import PageLayout from '@/app/layout/PageLayout/PageLayout'
import Header from '@/core/components/Header/Header'

interface IPublicAreaProps {
  /** The page is as high as the window and scrolls its parts by itself. */
  handleScrollInView?: boolean
  hideUnauthenticatedActions?: boolean
}

const PublicArea = (props: PropsWithChildren<IPublicAreaProps>) => {
  const { children, handleScrollInView, hideUnauthenticatedActions } = props

  return (
    <PageLayout
      centered
      fillWindow={handleScrollInView}
      header={
        <Header authenticatedArea={false} hideUnauthenticatedActions={hideUnauthenticatedActions} />
      }
    >
      {children}
    </PageLayout>
  )
}

export default PublicArea
