import { describe, expect, it } from 'vitest'
import { defineComponent, h, withDirectives } from 'vue'
import { mount } from '@vue/test-utils'
import { sanitizeHtml, vSanitizedHtml } from '../../src/richText/sanitizedHtml.js'

const SanitizedView = defineComponent({
  name: 'SanitizedView',
  props: { html: { type: String, required: true }, caption: { type: String, required: true } },
  setup: props => () => h('section', [
    h('h2', props.caption),
    withDirectives(h('div', { 'data-test': 'output' }), [[vSanitizedHtml, props.html]])
  ])
})

describe('sanitizeHtml', () => {
  it('removes scripts, event handlers and javascript URLs', () => {
    const html = sanitizeHtml([
      '<p onclick="alert(1)">Hallo</p>',
      '<script>alert(2)</script>',
      '<img src="x" onerror="alert(3)">',
      '<a href="javascript:alert(4)">Klick</a>',
      '<iframe src="https://example.com"></iframe>',
      '<p style="color: red" class="x">Stil</p>'
    ].join(''))

    expect(html).toBe('<p>Hallo</p><a rel="noopener noreferrer">Klick</a><p>Stil</p>')
  })

  it('keeps basic formatting, lists and tables', () => {
    const html = '<h3>Plan</h3><p><strong>Fett</strong> <em>kursiv</em> <s>weg</s></p>' +
      '<ul><li><p>Eins</p></li></ul><ol><li><p>Zwei</p></li></ol>' +
      '<table><tbody><tr><th colspan="1" rowspan="1"><p>Satz</p></th></tr><tr><td colspan="1" rowspan="1"><p>1</p></td></tr></tbody></table>'

    expect(sanitizeHtml(html)).toBe(html)
  })

  it('keeps h3 as the only heading and the text of other headings', () => {
    const html = sanitizeHtml('<h1>Eins</h1><h2>Zwei</h2><h3>Drei</h3><h4>Vier</h4>')

    expect(html).toBe('EinsZwei<h3>Drei</h3>Vier')
  })

  it('keeps safe links and forces rel noopener', () => {
    const html = sanitizeHtml('<a href="https://example.com" target="_blank" rel="opener">Seite</a>')

    expect(html).toBe('<a href="https://example.com" target="_blank" rel="noopener noreferrer">Seite</a>')
  })
})

describe('vSanitizedHtml', () => {
  it('renders sanitized HTML with the content styles and updates on change', async () => {
    const wrapper = mount(SanitizedView, { props: { html: '<p>Alt<script>alert(1)</script></p>', caption: 'Notiz' } })
    const output = wrapper.get('[data-test="output"]')

    expect(output.element.innerHTML).toBe('<p>Alt</p>')
    expect(output.classes()).toContain('ui-rich-text-content')

    await wrapper.setProps({ html: '<p onclick="alert(1)">Neu</p>' })

    expect(output.element.innerHTML).toBe('<p>Neu</p>')
  })

  it('leaves the rendered HTML alone when only other parts re-render', async () => {
    const wrapper = mount(SanitizedView, { props: { html: '<p>Bleibt</p>', caption: 'Notiz' } })
    const output = wrapper.get('[data-test="output"]')
    output.element.querySelector('p').dataset.marker = 'kept'

    await wrapper.setProps({ caption: 'Neue Notiz' })

    expect(wrapper.get('h2').text()).toBe('Neue Notiz')
    expect(output.element.querySelector('p').dataset.marker).toBe('kept')
  })
})
