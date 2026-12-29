import { useEffect, useState } from 'react'
import { Message } from '@tumaet/ui-react'
import DOMPurify from 'dompurify'
import { Loading } from '@/core/ui/Loading'
import { Prose } from '@/core/ui/Prose'
import { getHtmlTextLength } from '@/core/utils/validation'

interface IPublicTextProps {
  /** Address of an HTML file that the operator of the instance can replace. */
  file: string
}

/** A text that differs between instances, such as the imprint. */
export const PublicText = ({ file }: IPublicTextProps) => {
  const [html, setHtml] = useState<string | 'failed'>()

  useEffect(() => {
    const controller = new AbortController()

    const load = async () => {
      const response = await fetch(file, { signal: controller.signal })
      const text = response.ok ? DOMPurify.sanitize(await response.text()) : ''
      // For a missing file, the web server may send the empty page of the app
      setHtml(getHtmlTextLength(text.trim()) > 0 ? text : 'failed')
    }

    load().catch((error: unknown) => {
      if (!controller.signal.aborted) {
        console.warn(`Failed to load ${file}`, error)
        setHtml('failed')
      }
    })
    return () => controller.abort()
  }, [file])

  if (html === undefined) {
    return <Loading>Loading the text</Loading>
  }
  if (html === 'failed') {
    return (
      <Message severity='error'>
        The text could not be loaded. Reload the page to try again.
      </Message>
    )
  }
  return (
    <Prose>
      {/* eslint-disable-next-line react/no-danger -- sanitized above */}
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </Prose>
  )
}
