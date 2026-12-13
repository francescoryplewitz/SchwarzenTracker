<template>
  <ui-action-menu
    class="ui-data-table-actions"
    :label="label"
    :actions="actions"
    :test-id="testId"
    @select="$emit('select', $event, row)"
  />
</template>

<script>
import { defineComponent } from 'vue'
import UiActionMenu from '../actions/uiActionMenu.vue'

// Row menu for the `actions` slot of UiDataTable; the table ignores clicks on buttons, so the trigger never fires row-click
export default defineComponent({
  name: 'UiDataTableActions',

  components: { UiActionMenu },

  props: {
    row: { type: Object, required: true },
    label: { type: String, required: true },
    actions: { type: Array, required: true },
    testId: { type: String, default: 'ui-data-table-actions' }
  },

  emits: ['select']
})
</script>
