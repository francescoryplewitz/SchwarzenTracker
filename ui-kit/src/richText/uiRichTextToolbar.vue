<template>
  <div
    class="ui-rich-text-toolbar"
    role="toolbar"
    :aria-label="labels.toolbar"
  >
    <ui-icon-button
      v-for="key in buttons"
      :key="key"
      :label="labels[key]"
      :icon="icons.richText[key]"
      :variant="active[key] ? 'tint' : 'plain'"
      :aria-pressed="active[key]"
      :disable="disable"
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

const buttons = ['bold', 'italic', 'heading', 'bulletList', 'orderedList', 'link', 'table']

export default defineComponent({
  name: 'UiRichTextToolbar',

  components: { UiIconButton },

  props: {
    labels: { type: Object, required: true },
    active: { type: Object, required: true },
    disable: { type: Boolean, required: true },
    testId: { type: String, required: true }
  },

  emits: ['command'],

  setup () {
    return { buttons, icons }
  }
})
</script>

<style lang="scss">
.ui-rich-text-toolbar {
  display: flex;
  gap: 2px;
  padding: var(--ui-space-1);
  overflow-x: auto;
  border-bottom: 1px solid var(--ui-line);
  scrollbar-width: none;
}
</style>
