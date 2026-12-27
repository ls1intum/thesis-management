import type { ComponentProps } from 'react'
import { LinkSimpleIcon } from '@phosphor-icons/react'
import {
  Button,
  Popover,
  PopoverPopup,
  PopoverPortal,
  PopoverPositioner,
  PopoverTrigger,
} from '@tumaet/ui-react'
import { isAllowedUri } from '@tiptap/extension-link'
import type { Editor } from '@tiptap/react'
import { useEditorState } from '@tiptap/react'
import { useForm } from '@/core/hooks/form'
import { Row } from '@/core/ui/Row'
import { TextField } from '@/core/ui/TextField'
import richTextClasses from '@/core/ui/rich-text/rich-text.module.css'
import { ensureAbsoluteLinkHref } from '@/core/utils/format'

interface ILinkButtonProps extends Pick<ComponentProps<typeof Button>, 'tabIndex' | 'onFocus'> {
  editor: Editor
  opened: boolean
  setOpened: (opened: boolean) => void
}

/** Adds a link to the selection, or changes the one at the cursor. */
export const LinkButton = ({ editor, opened, setOpened, ...props }: ILinkButtonProps) => {
  const isActive = useEditorState({
    editor,
    selector: ({ editor: latest }) => latest.isActive('link'),
  })

  return (
    <Popover open={opened} onOpenChange={setOpened}>
      <PopoverTrigger
        render={
          <Button
            size='small'
            variant='text'
            severity='secondary'
            icon={<LinkSimpleIcon />}
            {...props}
          />
        }
        aria-label='Link'
        aria-pressed={isActive}
      />
      <PopoverPortal>
        <PopoverPositioner>
          <PopoverPopup aria-label='Link' finalFocus={() => editor.view.dom}>
            <LinkForm editor={editor} onDone={() => setOpened(false)} />
          </PopoverPopup>
        </PopoverPositioner>
      </PopoverPortal>
    </Popover>
  )
}

const LinkForm = ({ editor, onDone }: { editor: Editor; onDone: () => void }) => {
  const hasLink = editor.isActive('link')
  const { href: currentHref, 'th:href': expression } = editor.getAttributes('link') as {
    href?: string | null
    /** Filled in by the server when the email is sent. */
    'th:href'?: string | null
  }

  const form = useForm({
    initialValues: { href: currentHref ?? '' },
    validate: ({ href }) => {
      if (!href.trim()) {
        return { href: 'Enter an address.' }
      }
      return isAllowedUri(ensureAbsoluteLinkHref(href))
        ? {}
        : { href: 'Enter an address that starts with https:// or mailto:.' }
    },
  })

  const save = ({ href }: { href: string }) => {
    const address = ensureAbsoluteLinkHref(href)
    const chain = editor.chain().focus().extendMarkRange('link')
    if (editor.state.selection.empty && !hasLink) {
      // There is nothing to turn into a link, so the address becomes the text
      const from = editor.state.selection.from
      chain
        .insertContent({ type: 'text', text: address })
        .setTextSelection({ from, to: from + address.length })
    }
    chain.setLink({ href: address })
    if (expression) {
      // It would win over the address that was entered
      chain.updateAttributes('link', { 'th:href': null })
    }
    chain.run()
    onDone()
  }

  const remove = () => {
    editor.chain().focus().extendMarkRange('link').unsetLink().run()
    onDone()
  }

  return (
    <form
      onSubmit={(event) => void form.onSubmit(save)(event)}
      className={richTextClasses.linkForm}
    >
      <TextField
        label='Address'
        placeholder='https://example.org'
        hint={
          expression
            ? 'This link gets its address when the email is sent. A new address replaces it.'
            : undefined
        }
        {...form.field('href')}
      />
      <Row>
        <Button type='submit' size='small'>
          Save link
        </Button>
        {hasLink && (
          <Button size='small' variant='outlined' severity='secondary' onClick={remove}>
            Remove link
          </Button>
        )}
      </Row>
    </form>
  )
}
