import { RichTextEditor, useRichTextEditorContext } from '@mantine/tiptap'
import TextAlign from '@tiptap/extension-text-align'
import Underline from '@tiptap/extension-underline'
import type { Editor } from '@tiptap/react'
import { useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Combobox, Group, useCombobox } from '@mantine/core'
import ReactComponent from '@/core/group/pages/ResearchGroupSettingPage/components/EmailTemplateSettings/EmailTextEditor/Extension'
import type {
  IEmailTemplate,
  IMailVariableDto,
} from '@/core/group/requests/responses/emailtemplate'
import { useEffect, useMemo, useState } from 'react'
import { CaretDownIcon, CaretUpIcon, Plus } from '@phosphor-icons/react'
import { FontSize, TextStyle } from '@tiptap/extension-text-style'
import { doRequest } from '@/core/requests/request'
import { useParams } from 'react-router'
import { showSimpleError } from '@/core/utils/notification'
import { getApiResponseErrorMessage } from '@/core/requests/handler'
import {
  ThymeleafLink,
  inlineEmptyThymeleafText,
  thymeleafExtensions,
} from '@/core/group/pages/ResearchGroupSettingPage/components/EmailTemplateSettings/EmailTextEditor/thymeleaf'
import VariableComboboxOptions from '@/core/group/pages/ResearchGroupSettingPage/components/EmailTemplateSettings/EmailTextEditor/VariableComboboxOptions'

/** The editor's extensions; exported so tests round-trip templates through the same schema. */
export const createEmailEditorExtensions = (templateVariables: IMailVariableDto[]) => [
  StarterKit.configure({ underline: false, link: false }),
  Underline,
  ThymeleafLink,
  ...thymeleafExtensions,
  TextAlign.configure({ types: ['heading', 'paragraph', 'div'] }),
  ReactComponent.configure({ selectableVariables: templateVariables }),
  TextStyle,
  FontSize,
]

const getVariableLabel = (variable: IMailVariableDto): string => {
  return `<react-component variable="${variable.label}" group="${variable.group}"></react-component>`
}

// Function to convert HTML react-component tags to template variables
export const convertHtmlToTemplateVariables = (
  html: string,
  templateVariables: IMailVariableDto[],
): string => {
  for (const variable of templateVariables) {
    const reactComponentTag = getVariableLabel(variable)
    html = html.replaceAll(reactComponentTag, variable.templateVariable)
  }
  return html
}

// Function to convert template variables back to HTML react-component tags
export const convertTemplateVariablesToHtml = (
  text: string,
  templateVariables: IMailVariableDto[],
): string => {
  const replaceVariables = (html: string) => {
    for (const variable of templateVariables) {
      html = html.replaceAll(variable.templateVariable, getVariableLabel(variable))
    }
    return html
  }

  // Listed variables first (some are elements such as <span th:utext=…>), then give empty
  // Thymeleaf elements their inlined text, which may itself be a listed variable.
  return replaceVariables(inlineEmptyThymeleafText(replaceVariables(text)))
}

const convertExample = (text: string, templateVariables: IMailVariableDto[]): string => {
  for (const variable of templateVariables) {
    text = text.replaceAll(getVariableLabel(variable), variable.example)
  }
  return text
}

const isEditorReady = (editor: Editor | null) => {
  if (!editor) {
    return false
  }

  return (
    !editor.isDestroyed &&
    Boolean((editor as unknown as { commandManager?: unknown }).commandManager)
  )
}

interface IEmailTextEditorProps {
  editingTemplate?: IEmailTemplate | null
  setEditingTemplate?: (template: IEmailTemplate | null) => void
  setExampleText?: (text: string) => void
  stickyOffset?: number
}

const EmailTextEditor = ({
  editingTemplate,
  setEditingTemplate,
  setExampleText,
  stickyOffset = 0,
}: IEmailTextEditorProps) => {
  const [templateVariables, setTemplateVariables] = useState<IMailVariableDto[]>([])
  const { researchGroupId } = useParams<{ researchGroupId: string }>()

  const editor = useEditor(
    {
      shouldRerenderOnTransaction: true,
      extensions: createEmailEditorExtensions(templateVariables),
      content: convertTemplateVariablesToHtml(editingTemplate?.bodyHtml ?? '', templateVariables),
      onCreate: ({ editor: ed }) => {
        if (setExampleText) {
          setExampleText(convertExample(ed.getHTML(), templateVariables))
        }
      },
      onUpdate: ({ editor: ed }) => {
        if (setEditingTemplate && editingTemplate) {
          setEditingTemplate({
            ...editingTemplate,
            bodyHtml: convertHtmlToTemplateVariables(ed.getHTML(), templateVariables),
          })
        }

        if (setExampleText) {
          setExampleText(convertExample(ed.getHTML(), templateVariables))
        }
      },
    },
    [templateVariables],
  )

  // Update editor content if editingTemplate.bodyHtml changes.
  // Guard with isDestroyed: when `templateVariables` changes, useEditor's
  // own effect destroys the previous editor before this effect's closure runs,
  // and tiptap >= 3.23 nulls `editor.schema` on destroy (so getHTML throws).
  useEffect(() => {
    if (
      editor &&
      !editor.isDestroyed &&
      editingTemplate &&
      convertTemplateVariablesToHtml(editingTemplate.bodyHtml ?? '', templateVariables) !==
        editor.getHTML()
    ) {
      editor.commands.setContent(
        convertTemplateVariablesToHtml(editingTemplate.bodyHtml ?? '', templateVariables),
      )
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only re-sync editor content when bodyHtml or its variable mapping changes; full editingTemplate identity would loop
  }, [editingTemplate?.bodyHtml, editor, templateVariables])

  const fetchTemplateVariables = async () => {
    try {
      const response = await doRequest<IMailVariableDto[]>(
        `/v2/email-templates/${editingTemplate?.id}/variables`,
        {
          method: 'GET',
          requiresAuth: true,
          // A default template has no research group: preview it with this group's signature.
          params: researchGroupId ? { researchGroupId } : undefined,
        },
      )
      if (response.ok) {
        setTemplateVariables(response.data)
      } else {
        showSimpleError(getApiResponseErrorMessage(response))
      }
    } catch {
      showSimpleError('Failed to fetch template variables')
    }
  }

  useEffect(() => {
    if (editingTemplate) {
      void fetchTemplateVariables()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fetchTemplateVariables is recreated each render; only re-run when the editingTemplate id changes
  }, [editingTemplate?.id])

  const hasReadyEditor = isEditorReady(editor)

  return (
    <RichTextEditor editor={hasReadyEditor ? editor : null}>
      {hasReadyEditor && (
        <>
          <RichTextEditor.Toolbar sticky stickyOffset={stickyOffset}>
            <RichTextEditor.ControlsGroup>
              <RichTextEditor.Bold />
              <RichTextEditor.Italic />
              <RichTextEditor.Underline />
              <RichTextEditor.Strikethrough />
            </RichTextEditor.ControlsGroup>

            <RichTextEditor.ControlsGroup>
              <RichTextEditor.AlignLeft />
              <RichTextEditor.AlignCenter />
              <RichTextEditor.AlignJustify />
              <RichTextEditor.AlignRight />
            </RichTextEditor.ControlsGroup>

            <RichTextEditor.ControlsGroup>
              <RichTextEditor.BulletList />
              <RichTextEditor.OrderedList />
            </RichTextEditor.ControlsGroup>

            <RichTextEditor.ControlsGroup>
              <SafeHistoryControls />
            </RichTextEditor.ControlsGroup>

            <RichTextEditor.ControlsGroup>
              <RichTextEditor.Link />
              <RichTextEditor.Unlink />
            </RichTextEditor.ControlsGroup>

            <RichTextEditor.ControlsGroup>
              <FontSizeControl />
            </RichTextEditor.ControlsGroup>

            <InsertVariableButton selectableVariables={templateVariables} />
          </RichTextEditor.Toolbar>

          <RichTextEditor.Content />
        </>
      )}
    </RichTextEditor>
  )
}

interface IInsertVariableButtonProps {
  selectableVariables?: IMailVariableDto[]
}

function InsertVariableButton({ selectableVariables = [] }: IInsertVariableButtonProps) {
  const { editor } = useRichTextEditorContext()

  const insertVariable = (variable: IMailVariableDto) => {
    editor?.commands.insertContent(getVariableLabel(variable))
  }

  const [search, setSearch] = useState('')

  const combobox = useCombobox({
    onDropdownClose: () => {
      combobox.resetSelectedOption()
      combobox.focusTarget()
      setSearch('')
    },

    onDropdownOpen: () => {
      combobox.focusSearchInput()
    },
  })

  return (
    <Combobox
      store={combobox}
      width={250}
      position='bottom-start'
      onOptionSubmit={(val) => {
        const variable = selectableVariables.find((v) => v.templateVariable === val)
        if (variable) {
          insertVariable(variable)
        }
      }}
      offset={4}
      shadow='md'
    >
      <Combobox.Target withAriaAttributes={false}>
        <RichTextEditor.Control
          aria-label='Insert variable'
          title='Insert variable'
          onClick={() => combobox.toggleDropdown()}
          variant='default'
        >
          <Group gap={5} p={5}>
            <Plus size={14} />
            Add variable
          </Group>
        </RichTextEditor.Control>
      </Combobox.Target>

      <Combobox.Dropdown>
        <VariableComboboxOptions
          selectableVariables={selectableVariables}
          search={search}
          setSearch={setSearch}
        />
      </Combobox.Dropdown>
    </Combobox>
  )
}

function SafeHistoryControls() {
  const { editor } = useRichTextEditorContext()

  if (!isEditorReady(editor)) {
    return null
  }

  return (
    <>
      <RichTextEditor.Undo />
      <RichTextEditor.Redo />
    </>
  )
}

//TODO: OUR DEFAULT IS 16px, show that instead of empty as default
//TODO: Nicer Dropdown look

const FONT_SIZES = [
  { value: '', label: 'Default' },
  { value: '8px', label: '8' },
  { value: '9px', label: '9' },
  { value: '10px', label: '10' },
  { value: '11px', label: '11' },
  { value: '12px', label: '12' },
  { value: '14px', label: '14' },
  { value: '16px', label: '16' },
  { value: '18px', label: '18' },
  { value: '20px', label: '20' },
  { value: '24px', label: '24' },
  { value: '28px', label: '28' },
  { value: '32px', label: '32' },
  { value: '48px', label: '48' },
  { value: '64px', label: '64' },
  { value: '72px', label: '72' },
  { value: '96px', label: '96' },
  { value: '128px', label: '128' },
]

function getCurrentFontSize(editor: Editor): string {
  const attrs = editor.getAttributes('textStyle')
  return (attrs?.fontSize as string) ?? ''
}

export function FontSizeControl() {
  const { editor } = useRichTextEditorContext()
  const [value, setValue] = useState<string>('')

  const data = useMemo(() => FONT_SIZES, [])

  useEffect(() => {
    if (!editor) return

    const sync = () => setValue(getCurrentFontSize(editor))

    sync()
    editor.on('selectionUpdate', sync)
    editor.on('transaction', sync)

    return () => {
      editor.off('selectionUpdate', sync)
      editor.off('transaction', sync)
    }
  }, [editor])

  const apply = (next: string) => {
    if (!editor) return
    setValue(next)

    if (next === '') {
      editor.chain().focus().unsetFontSize().run()
    } else {
      editor.chain().focus().setFontSize(next).run()
    }
  }

  const combobox = useCombobox({
    onDropdownClose: () => {
      combobox.resetSelectedOption()
      combobox.focusTarget()
    },
  })

  return (
    <Combobox
      store={combobox}
      width={100}
      position='bottom-start'
      shadow='md'
      withinPortal
      onOptionSubmit={(val) => {
        apply(val) // val can be '' for Default
        combobox.closeDropdown()
      }}
    >
      <Combobox.Target withAriaAttributes={false}>
        <RichTextEditor.Control
          aria-label='Font size'
          title='Font size'
          onClick={() => combobox.toggleDropdown()}
          variant='default'
        >
          <Group gap={6} px={6}>
            {value ? value.replace('px', '') : 'Size'}
            {combobox.dropdownOpened ? <CaretUpIcon size={12} /> : <CaretDownIcon size={12} />}
          </Group>
        </RichTextEditor.Control>
      </Combobox.Target>

      <Combobox.Dropdown>
        <Combobox.Options mah={200} style={{ overflowY: 'auto' }}>
          {data.length > 0 ? (
            data.map((item) => (
              <Combobox.Option key={item.value || 'default'} value={item.value}>
                {item.label}
              </Combobox.Option>
            ))
          ) : (
            <Combobox.Empty>Nothing found</Combobox.Empty>
          )}
        </Combobox.Options>
      </Combobox.Dropdown>
    </Combobox>
  )
}

export default EmailTextEditor
