import type { PropsWithChildren } from 'react'
import PageLayout from '@/app/layout/PageLayout/PageLayout'
import Header from '@/core/components/Header/Header'

interface IPublicAreaProps {
  hideUnauthenticatedActions?: boolean
}

const PublicArea = (props: PropsWithChildren<IPublicAreaProps>) => {
  const { children, hideUnauthenticatedActions } = props

  return (
    <PageLayout
      centered
      header={
        <Header authenticatedArea={false} hideUnauthenticatedActions={hideUnauthenticatedActions} />
      }
    >
      {children}
    </PageLayout>
  )
}

export default PublicArea
