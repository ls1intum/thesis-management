import type { KeyboardEvent, ReactElement } from 'react'
import { useRef, useState } from 'react'
import {
  ArrowUUpLeftIcon,
  ArrowUUpRightIcon,
  CodeIcon,
  HighlighterIcon,
  ListBulletsIcon,
  ListNumbersIcon,
  MinusIcon,
  QuotesIcon,
  TextAlignCenterIcon,
  TextAlignJustifyIcon,
  TextAlignLeftIcon,
  TextAlignRightIcon,
  TextBIcon,
  TextItalicIcon,
  TextStrikethroughIcon,
  TextSubscriptIcon,
  TextSuperscriptIcon,
  TextTSlashIcon,
  TextUnderlineIcon,
} from '@phosphor-icons/react'
import type { ChainedCommands, Editor } from '@tiptap/react'
import { useEditorState } from '@tiptap/react'
import { IconButton } from '@/core/ui/IconButton'
import { LinkButton } from './LinkButton'
import classes from './rich-text.module.css'

interface ICommand {
  label: string
  icon: ReactElement
  run: (chain: ChainedCommands) => ChainedCommands
  /** For formats that are on or off. */
  isActive?: (editor: Editor) => boolean
  /** For commands that do not always have an effect. */
  isPossible?: (editor: Editor) => boolean
}

const mark = (name: string, label: string, icon: ReactElement, run: ICommand['run']): ICommand => ({
  label,
  icon,
  run,
  isActive: (editor) => editor.isActive(name),
})

const align = (textAlign: string, icon: ReactElement): ICommand => ({
  label: `Align ${textAlign}`,
  icon,
  run: (chain) => chain.setTextAlign(textAlign),
  isActive: (editor) => editor.isActive({ textAlign }),
})

const TEXT: ICommand[] = [
  mark('bold', 'Bold', <TextBIcon />, (chain) => chain.toggleBold()),
  mark('italic', 'Italic', <TextItalicIcon />, (chain) => chain.toggleItalic()),
  mark('underline', 'Underline', <TextUnderlineIcon />, (chain) => chain.toggleUnderline()),
  mark('strike', 'Strikethrough', <TextStrikethroughIcon />, (chain) => chain.toggleStrike()),
  mark('highlight', 'Highlight', <HighlighterIcon />, (chain) => chain.toggleHighlight()),
  mark('code', 'Code', <CodeIcon />, (chain) => chain.toggleCode()),
  mark('subscript', 'Subscript', <TextSubscriptIcon />, (chain) => chain.toggleSubscript()),
  mark('superscript', 'Superscript', <TextSuperscriptIcon />, (chain) => chain.toggleSuperscript()),
  { label: 'Clear formatting', icon: <TextTSlashIcon />, run: (chain) => chain.unsetAllMarks() },
]

const BLOCKS: ICommand[] = [
  mark('bulletList', 'Bullet list', <ListBulletsIcon />, (chain) => chain.toggleBulletList()),
  mark('orderedList', 'Numbered list', <ListNumbersIcon />, (chain) => chain.toggleOrderedList()),
  mark('blockquote', 'Quote', <QuotesIcon />, (chain) => chain.toggleBlockquote()),
  { label: 'Horizontal line', icon: <MinusIcon />, run: (chain) => chain.setHorizontalRule() },
]

const ALIGNMENT: ICommand[] = [
  align('left', <TextAlignLeftIcon />),
  align('center', <TextAlignCenterIcon />),
  align('justify', <TextAlignJustifyIcon />),
  align('right', <TextAlignRightIcon />),
]

const HISTORY: ICommand[] = [
  {
    label: 'Undo',
    icon: <ArrowUUpLeftIcon />,
    run: (chain) => chain.undo(),
    isPossible: (editor) => editor.can().undo(),
  },
  {
    label: 'Redo',
    icon: <ArrowUUpRightIcon />,
    run: (chain) => chain.redo(),
    isPossible: (editor) => editor.can().redo(),
  },
]

const COMMANDS = [...TEXT, ...BLOCKS, ...ALIGNMENT, ...HISTORY]

interface IToolbarProps {
  editor: Editor
  disabled?: boolean
  /** The form for a link is open. */
  linkOpened: boolean
  onLinkOpenedChange: (opened: boolean) => void
}

/** Formats of the text field. One stop for the Tab key: the arrow keys move between the buttons. */
export const Toolbar = (props: IToolbarProps) => {
  const { editor, disabled, linkOpened, onLinkOpenedChange } = props

  const toolbar = useRef<HTMLDivElement>(null)
  const [current, setCurrent] = useState('Bold')

  const states = useEditorState({
    editor,
    selector: ({ editor: latest }) =>
      Object.fromEntries(
        COMMANDS.map(({ label, isActive, isPossible }) => [
          label,
          { active: isActive?.(latest), possible: isPossible?.(latest) ?? true },
        ]),
      ),
  })

  const onKeyDown = (event: KeyboardEvent) => {
    const buttons = [...(toolbar.current?.querySelectorAll('button') ?? [])]
    const index = buttons.indexOf(event.target as HTMLButtonElement)
    const next = {
      ArrowRight: (index + 1) % buttons.length,
      ArrowLeft: (index - 1 + buttons.length) % buttons.length,
      Home: 0,
      End: buttons.length - 1,
    }[event.key]

    if (index >= 0 && next !== undefined) {
      event.preventDefault()
      buttons[next].focus()
    }
  }

  const buttonProps = (label: string) => ({
    tabIndex: label === current ? 0 : -1,
    onFocus: () => setCurrent(label),
    disabled,
  })

  const renderCommand = ({ label, icon, run }: ICommand) => {
    const { active, possible } = states[label]
    return (
      <IconButton
        key={label}
        label={label}
        icon={icon}
        aria-pressed={active}
        // Stays reachable, otherwise the focus would get lost with the last step
        aria-disabled={possible ? undefined : true}
        onClick={() => run(editor.chain().focus()).run()}
        {...buttonProps(label)}
      />
    )
  }

  return (
    <div
      ref={toolbar}
      role='toolbar'
      aria-label='Formatting'
      className={classes.toolbar}
      onKeyDown={onKeyDown}
      // The text keeps the focus, so typing can go on right after a click. Not so in the window for links,
      // whose events arrive here too although it is elsewhere in the page.
      onMouseDown={(event) => {
        if (event.target instanceof Node && event.currentTarget.contains(event.target)) {
          event.preventDefault()
        }
      }}
    >
      <div className={classes.group}>{TEXT.map(renderCommand)}</div>
      <div className={classes.group}>
        {BLOCKS.map(renderCommand)}
        <LinkButton
          editor={editor}
          opened={linkOpened}
          onOpenedChange={onLinkOpenedChange}
          {...buttonProps('Link')}
        />
      </div>
      <div className={classes.group}>{ALIGNMENT.map(renderCommand)}</div>
      <div className={classes.group}>{HISTORY.map(renderCommand)}</div>
    </div>
  )
}
