import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { Editor } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import { TableKit } from '@tiptap/extension-table'
import { Placeholder } from '@tiptap/extensions'

const headingLevel = 3

const commands = {
  bold: chain => chain.toggleBold(),
  italic: chain => chain.toggleItalic(),
  heading: chain => chain.toggleHeading({ level: headingLevel }),
  bulletList: chain => chain.toggleBulletList(),
  orderedList: chain => chain.toggleOrderedList(),
  table: chain => chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true }),
  addRow: chain => chain.addRowAfter(),
  addColumn: chain => chain.addColumnAfter(),
  deleteRow: chain => chain.deleteRow(),
  deleteColumn: chain => chain.deleteColumn(),
  deleteTable: chain => chain.deleteTable(),
  unlink: chain => chain.extendMarkRange('link').unsetLink()
}

// An address without scheme like 'www.example.com' would otherwise be stored as a relative link
const withScheme = href => (href === '' || /^[a-z][a-z0-9+.-]*:/i.test(href) ? href : `https://${href}`)

// Without a selection or a link at the caret the address itself becomes the linked text
const linkCommand = (editor, href) => {
  const chain = editor.chain().focus().extendMarkRange('link')
  if (href === '') {
    return chain.unsetLink()
  }
  if (editor.state.selection.empty && !editor.isActive('link')) {
    return chain.insertContent({ type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] })
  }
  return chain.setLink({ href })
}

const createExtensions = props => [
  StarterKit.configure({
    heading: { levels: [headingLevel] },
    link: { openOnClick: false, defaultProtocol: 'https' }
  }),
  TableKit.configure({ table: { resizable: false } }),
  Placeholder.configure({ placeholder: () => props.placeholder })
]

// Owns the Tiptap editor of UiRichTextField: model sync, commit on blur after a change, toolbar state and link editing
export function useRichTextEditor ({ props, emit, attributes }) {
  const stateTick = ref(0)
  const linkOpen = ref(false)
  const linkUrl = ref('')
  let changed = false
  // Last HTML shown or emitted, so the model watcher does not serialize the document again
  let shownHtml = props.modelValue

  const editor = new Editor({
    extensions: createExtensions(props),
    content: props.modelValue,
    editable: !props.disable,
    editorProps: { attributes },
    onTransaction: () => {
      stateTick.value += 1
    },
    onUpdate: () => {
      changed = true
      shownHtml = currentHtml()
      emit('update:modelValue', shownHtml)
    },
    onBlur: () => {
      if (changed) {
        changed = false
        emit('commit')
      }
    }
  })

  // An empty document is stored as '' instead of '<p></p>'
  const currentHtml = () => (editor.isEmpty ? '' : editor.getHTML())

  // Reading the tick re-evaluates the toolbar state after every transaction
  const active = computed(() => {
    stateTick.value
    return {
      bold: editor.isActive('bold'),
      italic: editor.isActive('italic'),
      heading: editor.isActive('heading', { level: headingLevel }),
      bulletList: editor.isActive('bulletList'),
      orderedList: editor.isActive('orderedList'),
      link: editor.isActive('link'),
      table: editor.isActive('table')
    }
  })

  const runCommand = (key) => {
    commands[key](editor.chain().focus()).run()
  }

  const closeLink = () => {
    linkOpen.value = false
    editor.commands.focus()
  }

  const toggleLink = () => {
    if (linkOpen.value) {
      closeLink()
      return
    }
    linkUrl.value = editor.getAttributes('link').href ?? ''
    linkOpen.value = true
  }

  // A rejected address like 'javascript:' keeps the link row open
  const applyLink = () => {
    const href = withScheme(linkUrl.value.trim())
    if (href !== '' && !editor.can().setLink({ href })) {
      return
    }
    linkCommand(editor, href).run()
    linkOpen.value = false
  }

  const unlink = () => {
    runCommand('unlink')
    linkOpen.value = false
  }

  const runToolbarCommand = (key) => {
    if (key === 'link') {
      toggleLink()
      return
    }
    runCommand(key)
  }

  watch(() => props.modelValue, (value) => {
    if (value !== shownHtml) {
      shownHtml = value
      editor.commands.setContent(value, { emitUpdate: false })
    }
  })

  watch(() => props.disable, (disable) => {
    editor.setEditable(!disable, false)
  })

  onBeforeUnmount(() => {
    editor.destroy()
  })

  return { editor, active, linkOpen, linkUrl, runCommand, runToolbarCommand, applyLink, unlink, closeLink }
}
