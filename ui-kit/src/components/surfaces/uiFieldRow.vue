<template>
  <!-- Row and sheet without wrapper, so UiListGroup keeps its separators between the rows -->
  <ui-list-row
    :label="label"
    :icon="icon"
    :description="description"
    :wrap="wrap"
    :value="value"
    :value-muted="muted"
    :chevron="editable"
    :clickable="editable"
    :test-id="testId"
    @click="sheetOpen = true"
  />
  <ui-sheet
    v-if="editable"
    v-model="sheetOpen"
    :title="sheetTitle"
    :close-label="closeLabel"
    :before-close="beforeClose"
    :test-id="`${testId}-sheet`"
  >
    <slot :close="close" />
  </ui-sheet>
</template>

<script>
import { defineComponent, ref } from 'vue'
import UiListRow from './uiListRow.vue'
import UiSheet from './uiSheet.vue'

export default defineComponent({
  name: 'UiFieldRow',

  components: { UiListRow, UiSheet },

  props: {
    label: { type: String, required: true },
    icon: { type: String, default: undefined },
    // Second line below the label, e.g. the text of a description field
    description: { type: String, default: undefined },
    // Description wraps over several lines instead of the ellipsis
    wrap: { type: Boolean, default: false },
    value: { type: [String, Number], default: undefined },
    // Dimmed value, e.g. "Standard · 1:30" while no own value is set
    muted: { type: Boolean, default: false },
    editable: { type: Boolean, default: false },
    // Required with editable
    sheetTitle: { type: String, default: undefined },
    closeLabel: { type: String, default: undefined },
    // Resolves false to keep the sheet open, e.g. useDirtyGuard().commitBeforeLeave
    beforeClose: { type: Function, default: () => true },
    testId: { type: String, default: 'ui-field-row' }
  },

  setup (props) {
    const sheetOpen = ref(false)

    // The slot closes through the same guard as the close button and the swipe
    const close = async () => {
      if (await props.beforeClose()) {
        sheetOpen.value = false
      }
    }

    return { sheetOpen, close }
  }
})
</script>
