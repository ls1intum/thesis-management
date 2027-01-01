import { Extension, Mark, Node, mergeAttributes } from '@tiptap/core'
import { Link } from '@tiptap/extension-link'

/**
 * Email templates are Thymeleaf templates. Their logic lives in attributes the rich text editor
 * does not know (`th:href` links, `th:if` conditions, `th:each` loops, `th:text`), and the editor
 * drops whatever its schema does not describe, so saving a template used to remove links and
 * conditions without notice. These extensions keep the attributes and the elements carrying them.
 *
 * `th:inline` is not kept: Thymeleaf evaluates inlined expressions in HTML templates without it.
 */
export const THYMELEAF_ATTRIBUTES = [
  'th:if',
  'th:unless',
  'th:each',
  'th:with',
  'th:text',
  'th:utext',
  'th:href',
  'th:remove',
] as const

const thymeleafAttributeSpecs = Object.fromEntries(
  THYMELEAF_ATTRIBUTES.map((name) => [
    name,
    {
      default: null,
      parseHTML: (element: HTMLElement) => element.getAttribute(name),
      renderHTML: (attributes: Record<string, unknown>) =>
        attributes[name] ? { [name]: attributes[name] } : {},
    },
  ]),
)

const hasThymeleafAttribute = (element: HTMLElement) =>
  THYMELEAF_ATTRIBUTES.some((name) => element.hasAttribute(name))

/** Keeps the attributes on the elements the editor already knows. */
export const ThymeleafAttributes = Extension.create({
  name: 'thymeleafAttributes',

  addGlobalAttributes() {
    return [
      {
        types: [
          'paragraph',
          'heading',
          'blockquote',
          'bulletList',
          'orderedList',
          'listItem',
          'link',
          'bold',
          'italic',
          'underline',
          'strike',
          'code',
        ],
        attributes: thymeleafAttributeSpecs,
      },
    ]
  },
})

/**
 * Links whose target is a Thymeleaf expression (`<a th:href="${thesisUrl}">`) have no plain
 * `href`, which the standard link extension requires; without this they lost their link.
 */
export const ThymeleafLink = Link.extend({
  parseHTML() {
    return [
      ...(this.parent?.() ?? []),
      {
        tag: 'a[th\\:href]',
        getAttrs: (element: HTMLElement) => (element.hasAttribute('href') ? false : {}),
      },
    ]
  },

  renderHTML({ mark, HTMLAttributes }) {
    if (HTMLAttributes['th:href'] && !HTMLAttributes.href) {
      const { href: _href, ...attributes } = mergeAttributes(
        this.options.HTMLAttributes,
        HTMLAttributes,
      )
      return ['a', attributes, 0]
    }
    return this.parent?.({ mark, HTMLAttributes }) ?? ['a', HTMLAttributes, 0]
  },
}).configure({ openOnClick: false, defaultProtocol: 'https' })

/** Ctrl+K or Cmd+K opens the form for the link at the cursor. */
export const editLinkShortcut = (onEditLink: () => void) =>
  Extension.create({
    name: 'editLinkShortcut',

    addKeyboardShortcuts() {
      return {
        'Mod-k': () => {
          onEditLink()
          return true
        },
      }
    },
  })

/** `<span th:if=…>` and `<span th:text=…>` around inline content. */
export const ThymeleafSpan = Mark.create({
  name: 'thymeleafSpan',
  priority: 1100,
  excludes: '',

  addAttributes() {
    return thymeleafAttributeSpecs
  },

  parseHTML() {
    return [
      {
        tag: 'span',
        getAttrs: (element: HTMLElement) => (hasThymeleafAttribute(element) ? {} : false),
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', HTMLAttributes, 0]
  },
})

/** `<div th:if=…>` and `<div th:each=…>` around blocks. */
export const ThymeleafDiv = Node.create({
  name: 'thymeleafDiv',
  group: 'block',
  content: 'block*',
  defining: true,

  addAttributes() {
    return thymeleafAttributeSpecs
  },

  parseHTML() {
    return [
      {
        tag: 'div',
        getAttrs: (element: HTMLElement) => (hasThymeleafAttribute(element) ? {} : false),
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', HTMLAttributes, 0]
  },
})

export const thymeleafExtensions = [ThymeleafAttributes, ThymeleafSpan, ThymeleafDiv]

const INLINE_TAGS = new Set(['a', 'span', 'strong', 'b', 'em', 'i', 'u'])
const SIMPLE_EXPRESSION = /^\$\{[^{}]+\}$/

/**
 * The editor cannot hold an empty inline element, such as
 * `<a th:href="${thesisUrl}" th:text="${thesisUrl}"></a>`, whose text Thymeleaf fills in from
 * `th:text`. Such elements get the equivalent inlined expression as their content instead
 * (`[[${thesisUrl}]]` for th:text, `[(${…})]` for th:utext), which renders the same email and,
 * for listed variables, shows as a variable chip in the editor.
 */
export const inlineEmptyThymeleafText = (html: string): string => {
  if (!/th:u?text=/.test(html)) {
    return html
  }
  const document = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
  let changed = false

  for (const element of Array.from(document.body.querySelectorAll('[th\\:text], [th\\:utext]'))) {
    if (!INLINE_TAGS.has(element.tagName.toLowerCase()) || element.textContent?.trim()) {
      continue
    }
    if (element.children.length > 0) {
      continue
    }
    const text = element.getAttribute('th:text')
    const utext = element.getAttribute('th:utext')
    if (text && SIMPLE_EXPRESSION.test(text)) {
      element.removeAttribute('th:text')
      element.textContent = `[[${text}]]`
      changed = true
    } else if (!text && utext && SIMPLE_EXPRESSION.test(utext)) {
      element.removeAttribute('th:utext')
      element.textContent = `[(${utext})]`
      changed = true
    }
  }

  return changed ? document.body.innerHTML : html
}
