import { Button, createTheme, MantineProvider } from '@mantine/core'
import { Toaster } from '@tumaet/ui-react'
import AppRoutes from '@/app/Routes'
import { toasts } from '@/core/utils/notification'
import { useColorScheme } from '@/core/hooks/color-scheme'
import AuthenticationProvider from '@/core/providers/AuthenticationContext/AuthenticationProvider'

import '@mantine/core/styles.layer.css'
import '@mantine/dates/styles.layer.css'
import '@mantine/tiptap/styles.css'
import '@mantine/dropzone/styles.css'
import 'mantine-datatable/styles.layer.css'
import '@mantine/carousel/styles.css'
import '@tumaet/ui-react/styles.css'
import '@/app/styles/global.css'

import buttonClasses from '@/app/styles/Buttons.module.css'

const theme = createTheme({
  respectReducedMotion: false,
  colors: {
    primary: [
      '#E7F5FF',
      '#D0EBFF',
      '#A5D8FF',
      '#74C0FC',
      '#4DABF7',
      '#339AF0',
      '#228BE6',
      '#1C7ED6',
      '#1971C2',
      '#1864AB',
      '#054378',
      '#001123',
    ],
  },
  primaryColor: 'primary',
  primaryShade: 7,
  components: {
    Button: Button.extend({
      classNames: buttonClasses,
    }),
  },
  breakpoints: {
    xxl: '88rem',
    '3xl': '120rem',
  },
})

const App = () => {
  const { colorScheme } = useColorScheme()

  return (
    <MantineProvider forceColorScheme={colorScheme} theme={theme}>
      <AuthenticationProvider>
        <AppRoutes />
        <Toaster manager={toasts} />
      </AuthenticationProvider>
    </MantineProvider>
  )
}

export default App
