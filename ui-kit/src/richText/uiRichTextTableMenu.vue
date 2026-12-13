<template>
  <div
    class="ui-rich-text-table-menu"
    role="toolbar"
    :aria-label="labels.tableMenu"
  >
    <ui-icon-button
      v-for="key in buttons"
      :key="key"
      :label="labels[key]"
      :icon="icons.richText[key]"
      :data-test="`${testId}-${key}`"
      @mousedown.prevent
      @click="$emit('command', key)"
    />
  </div>
</template>

<script>
import { defineComponent } from 'vue'
import { UiIconButton } from '../components/actions/index.js'
import { icons } from '../constants/icons.js'

const buttons = ['addRow', 'addColumn', 'deleteRow', 'deleteColumn', 'deleteTable']

// Shown while the cursor is inside a table
export default defineComponent({
  name: 'UiRichTextTableMenu',

  components: { UiIconButton },

  props: {
    labels: { type: Object, required: true },
    testId: { type: String, required: true }
  },

  emits: ['command'],

  setup () {
    return { buttons, icons }
  }
})
</script>

<style lang="scss">
.ui-rich-text-table-menu {
  display: flex;
  gap: 2px;
  padding: var(--ui-space-1);
  overflow-x: auto;
  border-bottom: 1px solid var(--ui-line);
  background: var(--ui-accent-soft);
  scrollbar-width: none;
}
</style>
