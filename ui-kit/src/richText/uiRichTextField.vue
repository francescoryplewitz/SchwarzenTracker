<template>
  <ui-field-frame
    class="ui-rich-text-field"
    :class="{ 'ui-rich-text-field--disabled': disable }"
    :label="label"
    :input-id="inputId"
    :error-message="errorMessage"
    :test-id="testId"
  >
    <div
      class="ui-rich-text-field__control"
      :aria-busy="pending"
    >
      <ui-rich-text-toolbar
        :labels="toolbarLabels"
        :active="active"
        :disable="disable"
        :test-id="testId"
        @command="runToolbarCommand"
      />
      <ui-rich-text-link-row
        v-if="linkOpen && !disable"
        v-model="linkUrl"
        :labels="toolbarLabels"
        :can-unlink="active.link"
        :test-id="testId"
        @apply="applyLink"
        @unlink="unlink"
        @close="closeLink"
      />
      <ui-rich-text-table-menu
        v-if="active.table && !disable"
        :labels="toolbarLabels"
        :test-id="testId"
        @command="runCommand"
      />
      <editor-content
        class="ui-rich-text-field__content"
        :editor="editor"
      />
      <q-spinner
        v-if="pending"
        class="ui-rich-text-field__pending"
        :data-test="`${testId}-pending`"
      />
    </div>
  </ui-field-frame>
</template>

<script>
import { defineComponent, useId } from 'vue'
import { EditorContent } from '@tiptap/vue-3'
import UiFieldFrame from '../components/inputs/uiFieldFrame.vue'
import UiRichTextLinkRow from './uiRichTextLinkRow.vue'
import UiRichTextTableMenu from './uiRichTextTableMenu.vue'
import UiRichTextToolbar from './uiRichTextToolbar.vue'
import { useRichTextEditor } from './useRichTextEditor.js'
import './richTextContent.scss'

export default defineComponent({
  name: 'UiRichTextField',

  components: { EditorContent, UiFieldFrame, UiRichTextLinkRow, UiRichTextTableMenu, UiRichTextToolbar },

  props: {
    modelValue: { type: String, default: '' },
    label: { type: String, required: true },
    placeholder: { type: String, default: '' },
    toolbarLabels: { type: Object, required: true },
    errorMessage: { type: String, default: '' },
    pending: { type: Boolean, default: false },
    disable: { type: Boolean, default: false },
    testId: { type: String, default: 'ui-rich-text-field' }
  },

  emits: ['update:modelValue', 'commit'],

  setup (props, { emit }) {
    const inputId = useId()
    const attributes = {
      id: inputId,
      class: 'ui-rich-text-content',
      role: 'textbox',
      'aria-multiline': 'true',
      'aria-labelledby': `${inputId}-label`,
      'data-test': `${props.testId}-content`
    }

    return { inputId, ...useRichTextEditor({ props, emit, attributes }) }
  }
})
</script>

<style lang="scss">
.ui-rich-text-field__control {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius-button);
  background: var(--ui-surface-raised);
  transition: border-color 0.15s, box-shadow 0.15s;

  &:focus-within {
    border-color: var(--ui-accent);
    box-shadow: 0 0 0 3px var(--ui-accent-soft);
  }
}

.ui-rich-text-field__content .ProseMirror {
  min-height: 120px;
  padding: var(--ui-space-3) 14px;
  outline: none;

  p.is-editor-empty:first-child::before {
    float: left;
    height: 0;
    color: var(--ui-text-muted);
    content: attr(data-placeholder);
    pointer-events: none;
  }
}

.ui-rich-text-field__pending {
  position: absolute;
  right: 14px;
  bottom: var(--ui-space-3);
  color: var(--ui-text-muted);
  font-size: 20px;
}

.ui-rich-text-field--disabled .ui-rich-text-field__control {
  opacity: 0.6;
}

.ui-field--error .ui-rich-text-field__control {
  border-color: var(--ui-negative);
  box-shadow: none;
}
</style>
