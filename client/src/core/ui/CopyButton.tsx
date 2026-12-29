import { useEffect, useState } from 'react'
import { CheckIcon, CopyIcon } from '@phosphor-icons/react'
import { Button } from '@tumaet/ui-react'
import { showSimpleError } from '@/core/utils/notification'

interface ICopyButtonProps {
  value: string
  /** Names what is copied, such as "Copy email". */
  label: string
}

/** Copies a text and confirms it for a moment. */
export const CopyButton = ({ value, label }: ICopyButtonProps) => {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return undefined
    const timeout = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timeout)
  }, [copied])

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
    } catch {
      showSimpleError('The browser did not allow copying. Select the text and copy it yourself.')
    }
  }

  return (
    <Button
      severity={copied ? 'success' : 'secondary'}
      variant='text'
      size='small'
      icon={copied ? <CheckIcon /> : <CopyIcon />}
      aria-label={copied ? 'Copied' : label}
      title={copied ? 'Copied' : label}
      onClick={() => void onCopy()}
    />
  )
}
