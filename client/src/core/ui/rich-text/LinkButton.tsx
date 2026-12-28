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
import { ensureAbsoluteLinkHref } from '@/core/utils/format'
import classes from './rich-text.module.css'

interface ILinkButtonProps extends Pick<
  ComponentProps<typeof Button>,
  'tabIndex' | 'onFocus' | 'disabled'
> {
  editor: Editor
  opened: boolean
  onOpenedChange: (opened: boolean) => void
}

/** Adds a link to the selection, or changes the one at the cursor. */
export const LinkButton = ({ editor, opened, onOpenedChange, ...props }: ILinkButtonProps) => {
  const isActive = useEditorState({
    editor,
    selector: ({ editor: latest }) => latest.isActive('link'),
  })

  return (
    <Popover open={opened} onOpenChange={onOpenedChange}>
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
            <LinkForm editor={editor} onDone={() => onOpenedChange(false)} />
          </PopoverPopup>
        </PopoverPositioner>
      </PopoverPortal>
    </Popover>
  )
}

const LinkForm = ({ editor, onDone }: { editor: Editor; onDone: () => void }) => {
  const currentHref = editor.getAttributes('link').href as string | undefined

  const form = useForm({
    initialValues: { href: currentHref ?? '' },
    validate: ({ href }) => {
      if (!href.trim()) {
        return { href: 'Enter an address.' }
      }
      // The editor ignores all others without saying so
      return isAllowedUri(ensureAbsoluteLinkHref(href))
        ? {}
        : { href: 'Enter an address that starts with https:// or mailto:.' }
    },
  })

  const save = ({ href }: { href: string }) => {
    const chain = editor.chain().focus().extendMarkRange('link')
    if (editor.state.selection.empty && !currentHref) {
      // There is nothing to turn into a link, so the address becomes the text
      const from = editor.state.selection.from
      chain.insertContent(href.trim()).setTextSelection({ from, to: from + href.trim().length })
    }
    chain.setLink({ href: href.trim() }).run()
    onDone()
  }

  const remove = () => {
    editor.chain().focus().extendMarkRange('link').unsetLink().run()
    onDone()
  }

  return (
    <form onSubmit={(event) => void form.onSubmit(save)(event)} className={classes.linkForm}>
      <TextField label='Address' placeholder='https://example.org' {...form.field('href')} />
      <Row>
        <Button type='submit' size='small'>
          Save link
        </Button>
        {currentHref && (
          <Button size='small' variant='outlined' severity='secondary' onClick={remove}>
            Remove link
          </Button>
        )}
      </Row>
    </form>
  )
}
