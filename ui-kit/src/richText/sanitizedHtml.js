import DOMPurify from 'dompurify'
import './richTextContent.scss'

// Own instance, so the link hook does not leak into other DOMPurify users of the app
const purifier = DOMPurify(window)

const config = {
  ALLOWED_TAGS: [
    'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'code', 'pre', 'blockquote', 'hr',
    'h3', 'ul', 'ol', 'li', 'a',
    'table', 'colgroup', 'col', 'thead', 'tbody', 'tr', 'th', 'td'
  ],
  ALLOWED_ATTR: ['href', 'target', 'rel', 'colspan', 'rowspan', 'colwidth']
}

purifier.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A') {
    node.setAttribute('rel', 'noopener noreferrer')
  }
})

export const sanitizeHtml = value => purifier.sanitize(value, config)

const render = (element, { value, oldValue }) => {
  if (value !== oldValue) {
    element.innerHTML = sanitizeHtml(value)
  }
}

export const vSanitizedHtml = {
  mounted (element, binding) {
    element.classList.add('ui-rich-text-content')
    render(element, binding)
  },
  updated: render
}
