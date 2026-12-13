<template>
  <div
    ref="root"
    class="ui-data-table"
    :data-test="testId"
  >
    <ui-empty-state
      v-if="rows.length === 0 && !loading"
      :title="emptyTitle"
      :description="emptyDescription"
      :icon="icons.data.list"
    />
    <template v-else-if="cardLayout">
      <div
        v-if="sortColumns.length > 0"
        class="ui-data-table__toolbar"
      >
        <ui-action-button
          tone="secondary"
          :label="sortLabel"
          :icon="icons.data.sort"
          :data-test="`${testId}-sort-button`"
          @click="sortOpen = true"
        />
      </div>
      <ul
        class="ui-data-table__cards"
        :data-test="`${testId}-cards`"
      >
        <li
          v-for="row in rows"
          :key="row[rowKey]"
        >
          <ui-data-table-card
            :row="row"
            :columns="columns"
            :clickable="clickable"
            :tabindex="clickable ? 0 : undefined"
            :test-id="`${testId}-card-${row[rowKey]}`"
            @click="clickRow($event, row)"
            @keydown.enter.self="clickRow($event, row)"
          >
            <template
              v-for="name in cellSlotNames"
              #[name]="slotProps"
            >
              <slot
                :name="name"
                v-bind="slotProps"
              />
            </template>
            <template
              v-if="$slots.actions"
              #actions
            >
              <slot
                name="actions"
                :row="row"
              />
            </template>
          </ui-data-table-card>
        </li>
      </ul>
      <ui-data-table-sort
        v-if="sortColumns.length > 0"
        v-model="sortOpen"
        :columns="sortColumns"
        :sort-by="sortBy"
        :title="sortSheetTitle"
        :close-label="closeLabel"
        :test-id="`${testId}-sort-sheet`"
        @update:sort-by="$emit('update:sortBy', $event)"
      />
    </template>
    <div
      v-else
      class="ui-data-table__frame"
    >
      <table
        class="ui-data-table__table"
        :data-test="`${testId}-table`"
      >
        <thead>
          <tr>
            <th
              v-for="column in columns"
              :key="column.name"
              scope="col"
              class="ui-data-table__head"
              :class="`ui-data-table__head--${column.align}`"
              :aria-sort="ariaSort(column)"
              :data-test="`${testId}-head-${column.name}`"
            >
              <button
                v-if="column.sortable"
                type="button"
                class="ui-data-table__sort ui-eyebrow"
                :class="{ 'ui-data-table__sort--active': sortBy?.name === column.name }"
                :data-test="`${testId}-sort-${column.name}`"
                @click="$emit('update:sortBy', nextSortBy(sortBy, column.name))"
              >
                <span>{{ column.label }}</span>
                <q-icon
                  class="ui-data-table__sort-icon"
                  :name="sortBy?.name === column.name && sortBy.descending ? icons.data.sortDescending : icons.data.sortAscending"
                />
              </button>
              <span
                v-else
                class="ui-eyebrow"
              >{{ column.label }}</span>
            </th>
            <th
              v-if="$slots.actions"
              scope="col"
              class="ui-data-table__head ui-data-table__head--actions"
            >
              <span class="ui-data-table__hidden">{{ actionsLabel }}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in rows"
            :key="row[rowKey]"
            class="ui-data-table__row"
            :class="{ 'ui-data-table__row--clickable': clickable }"
            :tabindex="clickable ? 0 : undefined"
            :data-test="`${testId}-row-${row[rowKey]}`"
            @click="clickRow($event, row)"
            @keydown.enter.self="clickRow($event, row)"
          >
            <td
              v-for="column in columns"
              :key="column.name"
              class="ui-data-table__cell"
              :class="[`ui-data-table__cell--${column.align}`, { 'ui-data-table__cell--primary': column.primary }]"
              :data-test="`${testId}-cell-${row[rowKey]}-${column.name}`"
            >
              <slot
                :name="cellSlotName(column)"
                v-bind="cellSlotProps(row, column)"
              >
                {{ cellValue(row, column) }}
              </slot>
            </td>
            <td
              v-if="$slots.actions"
              class="ui-data-table__cell ui-data-table__cell--actions"
            >
              <slot
                name="actions"
                :row="row"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div
      ref="end"
      class="ui-data-table__end"
      aria-hidden="true"
      :data-test="`${testId}-end`"
    />
    <div
      v-if="loading"
      class="ui-data-table__loading"
      :data-test="`${testId}-loading`"
    >
      <q-spinner size="24px" />
    </div>
  </div>
</template>

<script>
import { computed, defineComponent, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { icons } from '../../constants/icons.js'
import UiActionButton from '../actions/uiActionButton.vue'
import UiEmptyState from '../actions/uiEmptyState.vue'
import UiDataTableCard from './uiDataTableCard.vue'
import UiDataTableSort from './uiDataTableSort.vue'
import { cellSlotName, cellSlotProps, cellValue, nextSortBy } from './dataTableColumns.js'

// Below this container width the rows render as cards. The own width (ResizeObserver) decides, not the viewport,
// so the table also switches inside narrow panels. Before the first measurement the cards show (mobile first).
const TABLE_MIN_WIDTH = 600

// Sorting is controlled: the table only emits update:sortBy ({ name, descending }), the caller sorts the rows.
export default defineComponent({
  name: 'UiDataTable',

  components: { UiActionButton, UiEmptyState, UiDataTableCard, UiDataTableSort },

  props: {
    rows: { type: Array, required: true },
    columns: { type: Array, required: true },
    rowKey: { type: String, default: 'id' },
    sortBy: { type: Object, default: null },
    emptyTitle: { type: String, required: true },
    emptyDescription: { type: String, default: undefined },
    loading: { type: Boolean, default: false },
    sortLabel: { type: String, default: undefined },
    sortSheetTitle: { type: String, default: undefined },
    closeLabel: { type: String, default: undefined },
    actionsLabel: { type: String, default: undefined },
    // Declared as prop (bound by @row-click) so rows only look clickable when somebody listens
    onRowClick: { type: Function, default: undefined },
    testId: { type: String, default: 'ui-data-table' }
  },

  emits: ['update:sortBy', 'load-more'],

  setup (props, { emit, slots }) {
    const root = useTemplateRef('root')
    const end = useTemplateRef('end')
    const width = ref(0)
    const endVisible = ref(false)
    const sortOpen = ref(false)
    let resizeObserver
    let intersectionObserver

    const cardLayout = computed(() => width.value < TABLE_MIN_WIDTH)
    const clickable = computed(() => props.onRowClick !== undefined)
    const sortColumns = computed(() => props.columns.filter(column => column.sortable))
    const cellSlotNames = computed(() => Object.keys(slots).filter(name => name.startsWith('cell-')))

    const ariaSort = (column) => {
      if (props.sortBy?.name !== column.name) {
        return undefined
      }
      return props.sortBy.descending ? 'descending' : 'ascending'
    }

    // Links and buttons inside a row (e.g. the actions menu) keep their own action
    const clickRow = (event, row) => {
      if (clickable.value && event.target.closest('a, button') === null) {
        props.onRowClick(row)
      }
    }

    // Also re-emits after a finished load while the end of the list is still visible
    watch([endVisible, () => props.loading], ([visible, loading]) => {
      if (visible && !loading && props.rows.length > 0) {
        emit('load-more')
      }
    })

    onMounted(() => {
      resizeObserver = new ResizeObserver(([entry]) => {
        width.value = entry.contentRect.width
      })
      resizeObserver.observe(root.value)
      intersectionObserver = new IntersectionObserver(([entry]) => {
        endVisible.value = entry.isIntersecting
      }, { rootMargin: '200px' })
      intersectionObserver.observe(end.value)
    })

    onBeforeUnmount(() => {
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
    })

    return {
      icons,
      cardLayout,
      clickable,
      sortOpen,
      sortColumns,
      cellSlotNames,
      ariaSort,
      clickRow,
      nextSortBy,
      cellSlotName,
      cellSlotProps,
      cellValue
    }
  }
})
</script>

<style lang="scss">
.ui-data-table {
  // Offset for the sticky header when the page has its own sticky bar
  --ui-data-table-sticky-top: 0px;

  color: var(--ui-text);
  font-family: var(--ui-font-family);
}

.ui-data-table__toolbar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: var(--ui-space-3);
}

.ui-data-table__cards {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-3);
  margin: 0;
  padding: 0;
  list-style: none;
}

// clip instead of hidden keeps the page as scroll container, so the header can stick to it
.ui-data-table__frame {
  overflow: clip;
  border-radius: var(--ui-radius-card);
  background: var(--ui-surface);
}

.ui-data-table__table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
}

.ui-data-table__head {
  position: sticky;
  top: var(--ui-data-table-sticky-top);
  z-index: 1;
  height: 40px;
  padding: 0 var(--ui-space-4);
  border-bottom: 1px solid var(--ui-line);
  background: var(--ui-surface);
  font-weight: inherit;
  text-align: left;
  white-space: nowrap;
}

.ui-data-table__head--center {
  text-align: center;
}

.ui-data-table__head--right {
  text-align: right;
}

.ui-data-table__head--actions {
  width: 1%;
}

.ui-data-table__sort {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-1);
  min-height: var(--ui-touch-min);
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--ui-accent);
    outline-offset: 2px;
  }
}

.ui-data-table__sort-icon {
  font-size: 16px;
  opacity: 0.35;
}

// Mint only as signal: the active sort column
.ui-data-table__sort--active {
  color: var(--ui-accent-text);

  .ui-data-table__sort-icon {
    opacity: 1;
  }
}

.ui-data-table__hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.ui-data-table__cell {
  height: var(--ui-row-height);
  padding: 0 var(--ui-space-4);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-14);
  font-variant-numeric: tabular-nums;
}

.ui-data-table__row + .ui-data-table__row .ui-data-table__cell {
  border-top: 1px solid var(--ui-line);
}

.ui-data-table__cell--primary {
  color: var(--ui-text);
  font-size: var(--ui-font-15);
}

.ui-data-table__cell--center {
  text-align: center;
}

.ui-data-table__cell--right {
  text-align: right;
  white-space: nowrap;
}

.ui-data-table__cell--actions {
  width: 1%;
  padding: 0 var(--ui-space-2);
}

.ui-data-table__row--clickable {
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: var(--ui-line);
    outline: none;
  }
}

.ui-data-table__end {
  height: 1px;
}

.ui-data-table__loading {
  display: flex;
  justify-content: center;
  padding: var(--ui-space-4);
  color: var(--ui-accent);
}
</style>
