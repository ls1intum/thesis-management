import { MoonIcon, SunIcon } from '@phosphor-icons/react'
import { Button } from '@tumaet/ui-react'
import { useColorScheme } from '@/core/hooks/color-scheme'

export const ColorSchemeToggleButton = () => {
  const { colorScheme, toggleColorScheme } = useColorScheme()
  const isDark = colorScheme === 'dark'
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode'

  return (
    <Button
      variant='text'
      severity='secondary'
      icon={isDark ? <SunIcon size={20} /> : <MoonIcon size={20} />}
      aria-label={label}
      title={label}
      onClick={toggleColorScheme}
    />
  )
}
