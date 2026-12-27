import Highlight from '@tiptap/extension-highlight'
import { Link } from '@tiptap/extension-link'
import Subscript from '@tiptap/extension-subscript'
import Superscript from '@tiptap/extension-superscript'
import TextAlign from '@tiptap/extension-text-align'
import StarterKit from '@tiptap/starter-kit'
import { ensureAbsoluteLinkHref } from '@/core/utils/format'

/**
 * Links always get a protocol. While typing and pasting, `defaultProtocol` takes care of it. An address that
 * was entered in the toolbar is stored as it is: "example.com" would lead to a page below the current one (#802).
 */
const SmartLink = Link.extend({
  addCommands() {
    const parent = this.parent?.()
    const setLink = parent?.setLink
    if (!setLink) {
      return parent ?? {}
    }
    return {
      ...parent,
      setLink: (attributes) =>
        setLink({ ...attributes, href: ensureAbsoluteLinkHref(attributes.href) }),
    }
  },
})

/** What texts can contain. Everything else is dropped when a text is read or pasted. */
export const richTextExtensions = [
  StarterKit.configure({ link: false }),
  // While somebody edits, a click on a link only places the cursor. `RichText` opens links.
  SmartLink.configure({ defaultProtocol: 'https', openOnClick: false }),
  Superscript,
  Subscript,
  Highlight,
  TextAlign.configure({ types: ['heading', 'paragraph'] }),
]
