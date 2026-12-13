<template>
  <article
    class="ui-data-table-card"
    :class="{ 'ui-data-table-card--clickable': clickable }"
    :data-test="testId"
  >
    <header
      v-if="primary || secondary || $slots.actions"
      class="ui-data-table-card__header"
    >
      <div class="ui-data-table-card__heading">
        <div
          v-if="primary"
          class="ui-data-table-card__title"
          :data-test="`${testId}-title`"
        >
          <slot
            :name="cellSlotName(primary)"
            v-bind="cellSlotProps(row, primary)"
          >
            {{ cellValue(row, primary) }}
          </slot>
        </div>
        <div
          v-if="secondary"
          class="ui-data-table-card__subtitle"
          :data-test="`${testId}-subtitle`"
        >
          <slot
            :name="cellSlotName(secondary)"
            v-bind="cellSlotProps(row, secondary)"
          >
            {{ cellValue(row, secondary) }}
          </slot>
        </div>
      </div>
      <slot name="actions" />
    </header>
    <dl
      v-if="lines.length > 0"
      class="ui-data-table-card__lines"
    >
      <div
        v-for="column in lines"
        :key="column.name"
        class="ui-data-table-card__line"
        :data-test="`${testId}-line-${column.name}`"
      >
        <dt class="ui-data-table-card__label">
          {{ column.label }}
        </dt>
        <dd class="ui-data-table-card__value ui-num">
          <slot
            :name="cellSlotName(column)"
            v-bind="cellSlotProps(row, column)"
          >
            {{ cellValue(row, column) }}
          </slot>
        </dd>
      </div>
    </dl>
  </article>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { cellSlotName, cellSlotProps, cellValue } from './dataTableColumns.js'

export default defineComponent({
  name: 'UiDataTableCard',

  props: {
    row: { type: Object, required: true },
    columns: { type: Array, required: true },
    clickable: { type: Boolean, default: false },
    testId: { type: String, required: true }
  },

  setup (props) {
    const primary = computed(() => props.columns.find(column => column.primary))
    const secondary = computed(() => props.columns.find(column => column.secondary))
    const lines = computed(() => props.columns.filter(column => !column.primary && !column.secondary))

    return { primary, secondary, lines, cellSlotName, cellSlotProps, cellValue }
  }
})
</script>

<style lang="scss">
.ui-data-table-card {
  overflow: hidden;
  border-radius: var(--ui-radius-card);
  background: var(--ui-surface);
  color: var(--ui-text);
  font-family: var(--ui-font-family);
}

.ui-data-table-card--clickable {
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--ui-accent);
    outline-offset: 2px;
  }
}

.ui-data-table-card__header {
  display: flex;
  align-items: center;
  gap: var(--ui-space-3);
  min-height: var(--ui-row-height);
  padding: var(--ui-space-3) var(--ui-space-2) var(--ui-space-3) var(--ui-space-4);
}

.ui-data-table-card__heading {
  flex: 1;
  min-width: 0;
}

.ui-data-table-card__title {
  overflow: hidden;
  font-size: var(--ui-font-16);
  font-weight: var(--ui-weight-regular);
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-data-table-card__subtitle {
  margin-top: 2px;
  overflow: hidden;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-13);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-data-table-card__lines {
  margin: 0;
  padding: 0 var(--ui-space-4);
}

// Hairlines like the inset list group: between header and lines and between the lines
.ui-data-table-card__line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-3);
  min-height: 40px;
  border-top: 1px solid var(--ui-line);
}

.ui-data-table-card__lines:first-child .ui-data-table-card__line:first-child {
  border-top: 0;
}

.ui-data-table-card__label {
  flex: none;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-13);
}

.ui-data-table-card__value {
  min-width: 0;
  margin: 0;
  overflow: hidden;
  font-size: var(--ui-font-14);
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
