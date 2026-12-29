import type { KeyboardEvent, ReactElement } from 'react'
import { useRef, useState } from 'react'
import {
  ArrowUUpLeftIcon,
  ArrowUUpRightIcon,
  ListBulletsIcon,
  ListNumbersIcon,
  PlusIcon,
  TextAlignCenterIcon,
  TextAlignJustifyIcon,
  TextAlignLeftIcon,
  TextAlignRightIcon,
  TextBIcon,
  TextItalicIcon,
  TextStrikethroughIcon,
  TextUnderlineIcon,
} from '@phosphor-icons/react'
import {
  Select,
  SelectList,
  SelectPopup,
  SelectPortal,
  SelectPositioner,
  SelectTrigger,
  SelectValue,
} from '@tumaet/ui-react'
import type { ChainedCommands, Editor } from '@tiptap/react'
import { useEditorState } from '@tiptap/react'
import type { IMailVariableDto } from '@/core/group/requests/responses/emailtemplate'
import { IconButton } from '@/core/ui/IconButton'
import { classNames } from '@/core/ui/classNames'
import richTextClasses from '@/core/ui/rich-text/rich-text.module.css'
import classes from './EmailTextEditor.module.css'
import { LinkButton } from './LinkButton'
import VariableSelect from './VariableSelect'
import { variableToHtml } from './variable-html'

interface ICommand {
  label: string
  icon: ReactElement
  run: (chain: ChainedCommands) => ChainedCommands
  /** For formats that are on or off. */
  isActive?: (editor: Editor) => boolean
  /** For commands that do not always have an effect. */
  isPossible?: (editor: Editor) => boolean
}

const format = (
  name: string,
  label: string,
  icon: ReactElement,
  run: ICommand['run'],
): ICommand => ({ label, icon, run, isActive: (editor) => editor.isActive(name) })

const align = (textAlign: string, icon: ReactElement): ICommand => ({
  label: `Align ${textAlign}`,
  icon,
  run: (chain) => chain.setTextAlign(textAlign),
  isActive: (editor) => editor.isActive({ textAlign }),
})

const TEXT: ICommand[] = [
  format('bold', 'Bold', <TextBIcon />, (chain) => chain.toggleBold()),
  format('italic', 'Italic', <TextItalicIcon />, (chain) => chain.toggleItalic()),
  format('underline', 'Underline', <TextUnderlineIcon />, (chain) => chain.toggleUnderline()),
  format('strike', 'Strikethrough', <TextStrikethroughIcon />, (chain) => chain.toggleStrike()),
]

const ALIGNMENT: ICommand[] = [
  align('left', <TextAlignLeftIcon />),
  align('center', <TextAlignCenterIcon />),
  align('justify', <TextAlignJustifyIcon />),
  align('right', <TextAlignRightIcon />),
]

const LISTS: ICommand[] = [
  format('bulletList', 'Bullet list', <ListBulletsIcon />, (chain) => chain.toggleBulletList()),
  format('orderedList', 'Numbered list', <ListNumbersIcon />, (chain) => chain.toggleOrderedList()),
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

const COMMANDS = [...TEXT, ...ALIGNMENT, ...LISTS, ...HISTORY]

const DEFAULT_SIZE = 'default'

const FONT_SIZES = [
  { key: DEFAULT_SIZE, value: DEFAULT_SIZE, label: 'Default' },
  ...[8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 48, 64, 72, 96, 128].map((size) => ({
    key: size,
    value: `${size}px`,
    label: String(size),
  })),
]

interface IEditorToolbarProps {
  editor: Editor
  variables: IMailVariableDto[]
  linkOpened: boolean
  setLinkOpened: (opened: boolean) => void
}

/** Formats and variables of an email. One stop for the Tab key: the arrow keys move between the buttons. */
export const EditorToolbar = (props: IEditorToolbarProps) => {
  const { editor, variables, linkOpened, setLinkOpened } = props

  const toolbar = useRef<HTMLDivElement>(null)
  const [current, setCurrent] = useState('Bold')

  const { states, fontSize } = useEditorState({
    editor,
    selector: ({ editor: latest }) => ({
      states: Object.fromEntries(
        COMMANDS.map(({ label, isActive, isPossible }) => [
          label,
          { active: isActive?.(latest), possible: isPossible?.(latest) ?? true },
        ]),
      ),
      fontSize: latest.getAttributes('textStyle').fontSize as string | null | undefined,
    }),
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

  const stopProps = (label: string) => ({
    tabIndex: label === current ? 0 : -1,
    onFocus: () => setCurrent(label),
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
        {...stopProps(label)}
      />
    )
  }

  const changeFontSize = (size: string | null) => {
    const chain = editor.chain().focus()
    if (size && size !== DEFAULT_SIZE) {
      chain.setFontSize(size).run()
    } else {
      chain.unsetFontSize().run()
    }
  }

  return (
    <div
      ref={toolbar}
      role='toolbar'
      aria-label='Formatting'
      className={classNames(richTextClasses.toolbar, classes.toolbar)}
      onKeyDown={onKeyDown}
      onMouseDown={(event) => {
        // The text keeps the focus, so typing can go on right after a click. The lists and the form of the link
        // pass their events on as well, although they are somewhere else in the page.
        if (event.currentTarget.contains(event.target as Element)) {
          event.preventDefault()
        }
      }}
    >
      <div className={richTextClasses.group}>{TEXT.map(renderCommand)}</div>
      <div className={richTextClasses.group}>{ALIGNMENT.map(renderCommand)}</div>
      <div className={richTextClasses.group}>
        {LISTS.map(renderCommand)}
        <LinkButton
          editor={editor}
          opened={linkOpened}
          setOpened={setLinkOpened}
          {...stopProps('Link')}
        />
      </div>
      <div className={richTextClasses.group}>{HISTORY.map(renderCommand)}</div>
      <Select items={FONT_SIZES} value={fontSize ?? DEFAULT_SIZE} onValueChange={changeFontSize}>
        <SelectTrigger
          size='small'
          aria-label='Font size'
          className={classes.fontSize}
          {...stopProps('Font size')}
        >
          <SelectValue>
            {(size: string) => (size === DEFAULT_SIZE ? 'Size' : size.replace('px', ''))}
          </SelectValue>
        </SelectTrigger>
        <SelectPortal>
          <SelectPositioner>
            <SelectPopup finalFocus={() => editor.view.dom}>
              <SelectList aria-label='Font size' />
            </SelectPopup>
          </SelectPositioner>
        </SelectPortal>
      </Select>
      <VariableSelect
        label='Add variable'
        variables={variables}
        onSelect={(variable) =>
          editor.chain().focus().insertContent(variableToHtml(variable)).run()
        }
        finalFocus={() => editor.view.dom}
        className={classes.addVariable}
        {...stopProps('Add variable')}
      >
        <PlusIcon size={14} aria-hidden />
        Add variable
      </VariableSelect>
    </div>
  )
}
