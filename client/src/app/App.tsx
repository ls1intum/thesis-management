import { Toaster } from '@tumaet/ui-react'
import AppRoutes from '@/app/Routes'
import { toasts } from '@/core/utils/notification'
import { useColorScheme } from '@/core/hooks/color-scheme'
import AuthenticationProvider from '@/core/providers/AuthenticationContext/AuthenticationProvider'

import '@tumaet/ui-react/styles.css'
import '@/app/styles/tokens.css'
import '@/app/styles/global.css'

const App = () => {
  // Pages without the header have a colour scheme too
  useColorScheme()

  return (
    <AuthenticationProvider>
      <AppRoutes />
      <Toaster manager={toasts} />
    </AuthenticationProvider>
  )
}

export default App
