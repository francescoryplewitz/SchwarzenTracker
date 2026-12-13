<template>
  <div
    class="ui-stat-tile"
    :class="{ 'ui-stat-tile--wide': wide, 'ui-stat-tile--accent': accent }"
    :data-test="testId"
  >
    <div class="ui-stat-tile__head">
      <span
        class="ui-stat-tile__label"
        :data-test="`${testId}-label`"
      >
        <q-icon
          v-if="icon"
          :name="icon"
          :data-test="`${testId}-icon`"
        />{{ label }}
      </span>
      <span
        v-if="description"
        class="ui-stat-tile__description"
        :data-test="`${testId}-description`"
      >{{ description }}</span>
    </div>
    <span
      class="ui-stat-tile__value ui-num"
      :data-test="`${testId}-value`"
    >{{ value }}<small
      v-if="unit"
      :data-test="`${testId}-unit`"
    >{{ unit }}</small></span>
  </div>
</template>

<script>
import { defineComponent } from 'vue'

export default defineComponent({
  name: 'UiStatTile',

  props: {
    // e.g. "Volumen"
    label: { type: String, required: true },
    // Formatted by the app, e.g. "5.345" or "1:02:15"
    value: { type: [String, Number], required: true },
    // Muted after the value, e.g. "kg" or "/15"
    unit: { type: String, default: undefined },
    icon: { type: String, default: undefined },
    // Second line below the label, e.g. "ohne Pausen"
    description: { type: String, default: undefined },
    // Spans both columns of UiStatGrid, label left and a larger value right
    wide: { type: Boolean, default: false },
    // Value in the accent color, e.g. new records
    accent: { type: Boolean, default: false },
    testId: { type: String, default: 'ui-stat-tile' }
  }
})
</script>

<style lang="scss">
.ui-stat-tile {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-1);
  min-width: 0;
  padding: var(--ui-space-3) var(--ui-space-4);
  border-radius: var(--ui-radius-card);
  background: var(--ui-surface);
  color: var(--ui-text);
  font-family: var(--ui-font-family);
}

.ui-stat-tile__head {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.ui-stat-tile__label {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-12);
  letter-spacing: 0.12em;
  text-transform: uppercase;

  .q-icon {
    font-size: 15px;
  }
}

.ui-stat-tile__description {
  color: var(--ui-text-muted);
  font-size: var(--ui-font-12);
}

.ui-stat-tile__value {
  font-size: 24px;
  font-weight: var(--ui-weight-light);

  small {
    margin-left: 2px;
    color: var(--ui-text-muted);
    font-size: var(--ui-font-15);
  }
}

.ui-stat-tile--accent .ui-stat-tile__value {
  color: var(--ui-accent-text);
}

.ui-stat-tile--wide {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  grid-column: 1 / -1;

  .ui-stat-tile__value {
    font-size: 32px;
  }
}
</style>
