<template>
  <q-item
    :clickable="clickable"
    :to="to"
    class="ui-list-row"
    :class="[`ui-list-row--${tone}`, { 'ui-list-row--icon': icon || number !== undefined, 'ui-list-row--selected': selected }]"
    :aria-current="selected ? 'true' : undefined"
    :data-test="testId"
    @click="$emit('click', $event)"
  >
    <span
      v-if="number !== undefined"
      class="ui-list-row__icon ui-list-row__number ui-num"
      :data-test="`${testId}-number`"
    >{{ number }}</span>
    <span
      v-else-if="icon"
      class="ui-list-row__icon"
      :class="iconTone && `ui-list-row__icon--${iconTone}`"
      :data-test="`${testId}-icon`"
    >
      <q-icon :name="icon" />
    </span>
    <span class="ui-list-row__text">
      <span class="ui-list-row__heading">
        <span
          class="ui-list-row__label"
          :data-test="`${testId}-label`"
        >{{ label }}</span>
        <slot name="badge" />
      </span>
      <span
        v-if="description"
        class="ui-list-row__description"
        :class="{ 'ui-list-row__description--wrap': wrap }"
        :data-test="`${testId}-description`"
      >{{ description }}</span>
      <span
        v-if="note"
        class="ui-list-row__note"
        :data-test="`${testId}-note`"
      >{{ note }}</span>
    </span>
    <span
      v-if="value !== undefined"
      class="ui-list-row__value ui-num"
      :class="{ 'ui-list-row__value--muted': valueMuted }"
      :data-test="`${testId}-value`"
    >{{ value }}</span>
    <slot name="end" />
    <q-icon
      v-if="chevron"
      class="ui-list-row__chevron"
      :name="icons.navigation.chevronRight"
      :data-test="`${testId}-chevron`"
    />
  </q-item>
</template>

<script>
import { defineComponent } from 'vue'
import { icons } from '../../constants/icons.js'

export default defineComponent({
  name: 'UiListRow',

  props: {
    label: { type: String, required: true },
    icon: { type: String, default: undefined },
    // Colors only the icon field, e.g. the status of a past workout
    iconTone: {
      type: String,
      default: undefined,
      validator: value => ['positive', 'negative', 'warning'].includes(value)
    },
    // Position in the icon field instead of an icon, e.g. the order of a plan exercise
    number: { type: Number, default: undefined },
    // Second, muted text line below the label, cut off with an ellipsis
    description: { type: String, default: undefined },
    // Description wraps over several lines instead of the ellipsis, e.g. a plan description
    wrap: { type: Boolean, default: false },
    // Third line in the negative tone that wraps, e.g. why an entry failed
    note: { type: String, default: undefined },
    value: { type: [String, Number], default: undefined },
    // Dims the value further, e.g. a default that applies while no own value is set
    valueMuted: { type: Boolean, default: false },
    chevron: { type: Boolean, default: false },
    selected: { type: Boolean, default: false },
    // Display-only rows (e.g. read-only values) are no button and take no focus
    clickable: { type: Boolean, default: true },
    to: { type: [String, Object], default: undefined },
    tone: {
      type: String,
      default: 'default',
      validator: value => ['default', 'accent', 'negative'].includes(value)
    },
    testId: { type: String, default: 'ui-list-row' }
  },

  emits: ['click'],

  setup () {
    return { icons }
  }
})
</script>

<style lang="scss">
.q-item.ui-list-row {
  position: relative;
  align-items: center;
  gap: var(--ui-space-3);
  min-height: var(--ui-row-height);
  padding: 0 var(--ui-space-4);
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-15);
  font-weight: var(--ui-weight-regular);
}

.ui-list-row__icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: var(--ui-radius-button);
  background: color-mix(in srgb, var(--ui-text-muted) 14%, transparent);
  color: var(--ui-text-muted);
  font-size: 18px;
}

@each $tone in positive, negative, warning {
  .ui-list-row__icon--#{$tone} {
    background: var(--ui-#{$tone}-soft);
    color: var(--ui-#{$tone});
  }
}

.ui-list-row__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: var(--ui-space-2) 0;
}

.ui-list-row__heading {
  display: flex;
  align-items: center;
  gap: var(--ui-space-2);
  min-width: 0;

  // Badges keep their size, the label is cut off
  > :not(.ui-list-row__label) {
    flex: none;
  }
}

.ui-list-row__label,
.ui-list-row__description {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-list-row__description {
  color: var(--ui-text-muted);
  font-size: var(--ui-font-13);
}

.ui-list-row__description--wrap {
  overflow-wrap: anywhere;
  white-space: pre-line;
}

.ui-list-row__note {
  color: var(--ui-negative);
  font-size: var(--ui-font-13);
}

.ui-list-row__value {
  flex: none;
  max-width: 50%;
  overflow: hidden;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-14);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-list-row__number {
  color: var(--ui-text);
  font-size: var(--ui-font-13);
}

.ui-list-row__value--muted {
  opacity: 0.75;
}

.ui-list-row__chevron {
  flex: none;
  color: var(--ui-text-muted);
  font-size: 20px;
}

.q-item.ui-list-row--selected {
  background: var(--ui-accent-soft);
  font-weight: var(--ui-weight-medium);

  &::after {
    content: '';
    position: absolute;
    top: 10px;
    bottom: 10px;
    left: 0;
    width: 3px;
    border-radius: 0 2px 2px 0;
    background: var(--ui-accent);
  }

  .ui-list-row__icon,
  .ui-list-row__chevron {
    color: var(--ui-accent-text);
  }
}

// Call to action, e.g. "Übung hinzufügen" below a list
.q-item.ui-list-row--accent {
  color: var(--ui-accent-text);

  .ui-list-row__icon {
    background: var(--ui-accent-soft);
    color: var(--ui-accent-text);
  }
}

.q-item.ui-list-row--negative {
  color: var(--ui-negative);

  .ui-list-row__icon {
    background: var(--ui-negative-soft);
    color: var(--ui-negative);
  }
}
</style>
