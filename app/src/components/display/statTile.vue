<template>
  <div
    class="stat-tile ui-group"
    :class="{ 'stat-tile--wide': wide, 'stat-tile--accent': accent }"
    :data-test="testId"
  >
    <div class="stat-tile__head">
      <span
        class="stat-tile__label"
        :data-test="`${testId}-label`"
      >
        <ui-icon
          v-if="icon"
          :name="icon"
          :data-test="`${testId}-icon`"
        />{{ label }}
      </span>
      <span
        v-if="description"
        class="stat-tile__description"
        :data-test="`${testId}-description`"
      >{{ description }}</span>
    </div>
    <span
      class="stat-tile__value ui-num"
      :data-test="`${testId}-value`"
    >{{ value }}<small
      v-if="unit"
      :data-test="`${testId}-unit`"
    >{{ unit }}</small></span>
  </div>
</template>

<script>
import { defineComponent } from 'vue'
import { UiIcon } from '@schwarzentracker/ui-kit'

export default defineComponent({
  name: 'StatTile',

  components: { UiIcon },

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
    // Spans both columns of StatGrid, label left and a larger value right
    wide: { type: Boolean, default: false },
    // Value in the accent color, e.g. new records
    accent: { type: Boolean, default: false },
    testId: { type: String, default: 'stat-tile' }
  }
})
</script>

<style lang="scss">
.stat-tile {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-small);
  min-width: 0;
  padding: var(--ui-space-small) var(--ui-space-large);
  border-radius: var(--ui-radius-large);
  color: var(--ui-text);
  font-family: var(--ui-font-family);
}

.stat-tile__head {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.stat-tile__label {
  display: flex;
  align-items: center;
  gap: var(--ui-space-small);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
}

.stat-tile__description {
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
}

.stat-tile__value {
  font-size: var(--ui-font-title);
  font-weight: var(--ui-weight-regular);

  small {
    color: var(--ui-text-muted);
    font-size: var(--ui-font-text);
  }
}

.stat-tile--accent .stat-tile__value {
  color: var(--ui-accent-text);
}

.stat-tile--wide {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  grid-column: 1 / -1;
}
</style>
