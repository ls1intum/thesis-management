import { Node } from '@tiptap/core'
import { ReactNodeViewRenderer } from '@tiptap/react'
import type { IMailVariableDto } from '@/core/group/requests/responses/emailtemplate'
import VariableComponent from './VariableComponent'

export default Node.create({
  name: 'react-component',
  group: 'inline',
  inline: true,
  atom: true,

  addOptions() {
    return {
      selectableVariables: [] as IMailVariableDto[],
    }
  },

  addAttributes() {
    return {
      variable: { default: null },
      group: { default: null },
    }
  },

  parseHTML() {
    return [{ tag: 'react-component' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['react-component', HTMLAttributes]
  },

  addNodeView() {
    return ReactNodeViewRenderer(VariableComponent)
  },
})
