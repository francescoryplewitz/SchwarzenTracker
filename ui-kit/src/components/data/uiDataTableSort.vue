<template>
  <ui-sheet
    :model-value="modelValue"
    :title="title"
    :close-label="closeLabel"
    :test-id="testId"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <ui-list-group :test-id="`${testId}-options`">
      <ui-list-row
        v-for="column in columns"
        :key="column.name"
        :label="column.label"
        :selected="sortBy?.name === column.name"
        :test-id="`${testId}-option-${column.name}`"
        @click="$emit('update:sortBy', nextSortBy(sortBy, column.name))"
      >
        <template
          v-if="sortBy?.name === column.name"
          #end
        >
          <q-icon
            class="ui-data-table-sort__direction"
            :name="sortBy.descending ? icons.data.sortDescending : icons.data.sortAscending"
            :data-test="`${testId}-direction`"
          />
        </template>
      </ui-list-row>
    </ui-list-group>
  </ui-sheet>
</template>

<script>
import { defineComponent } from 'vue'
import { icons } from '../../constants/icons.js'
import UiSheet from '../surfaces/uiSheet.vue'
import UiListGroup from '../surfaces/uiListGroup.vue'
import UiListRow from '../surfaces/uiListRow.vue'
import { nextSortBy } from './dataTableColumns.js'

// Mobile sort: tapping a column sorts ascending, tapping the active column again flips the direction.
// The sheet stays open so the direction can be flipped; the close button dismisses it.
export default defineComponent({
  name: 'UiDataTableSort',

  components: { UiSheet, UiListGroup, UiListRow },

  props: {
    modelValue: { type: Boolean, default: false },
    columns: { type: Array, required: true },
    sortBy: { type: Object, default: null },
    title: { type: String, required: true },
    closeLabel: { type: String, required: true },
    testId: { type: String, required: true }
  },

  emits: ['update:modelValue', 'update:sortBy'],

  setup () {
    return { icons, nextSortBy }
  }
})
</script>

<style lang="scss">
.ui-data-table-sort__direction {
  flex: none;
  color: var(--ui-accent-text);
  font-size: 20px;
}
</style>
