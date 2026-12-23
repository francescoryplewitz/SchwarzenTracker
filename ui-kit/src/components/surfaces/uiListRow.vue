<template>
  <q-item
    :clickable="clickable"
    :to="to"
    class="ui-list-row"
    :class="{ 'ui-list-row--icon': icon || number !== undefined, 'ui-list-row--selected': selected, 'ui-list-row--wrap': wrap }"
    :aria-current="selected ? 'true' : undefined"
    :data-test="testId"
    @click="$emit('click', $event)"
  >
    <slot name="start" />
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
        :data-test="`${testId}-description`"
      >{{ description }}</span>
      <span
        v-if="note"
        class="ui-list-row__note"
        :data-test="`${testId}-note`"
      >{{ note }}</span>
    </span>
    <slot name="end" />
    <q-icon
      v-if="selected"
      class="ui-list-row__check"
      :name="icons.form.check"
      :data-test="`${testId}-check`"
    />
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
    // Label and description wrap over several lines instead of the ellipsis, e.g. an exercise name
    wrap: { type: Boolean, default: false },
    // Third line in the negative tone that wraps, e.g. why an entry failed
    note: { type: String, default: undefined },
    chevron: { type: Boolean, default: false },
    // The chosen entry of a choice list: a mint check at the end
    selected: { type: Boolean, default: false },
    // Display-only rows (e.g. read-only values) are no button and take no focus
    clickable: { type: Boolean, default: true },
    to: { type: [String, Object], default: undefined },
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
  gap: var(--ui-space-large);
  min-height: var(--ui-row-height);
  padding: 0 var(--ui-space-large);
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
  font-weight: var(--ui-weight-regular);
}

.ui-list-row__icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 24px;
  height: 24px;
  color: var(--ui-text-muted);
  font-size: 22px;
}

@each $tone in positive, negative, warning {
  .ui-list-row__icon--#{$tone} {
    color: var(--ui-#{$tone});
  }
}

.ui-list-row__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0;
  min-width: 0;
  padding: var(--ui-space-small) 0;
}

.ui-list-row__heading {
  display: flex;
  align-items: center;
  gap: var(--ui-space-small);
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
  font-size: var(--ui-font-text);
}

.ui-list-row--wrap {
  .ui-list-row__label,
  .ui-list-row__description {
    overflow-wrap: anywhere;
    white-space: pre-line;
  }
}

.ui-list-row__note {
  color: var(--ui-negative);
  font-size: var(--ui-font-text);
}

.ui-list-row__number {
  color: var(--ui-text);
  font-size: var(--ui-font-text);
}

.ui-list-row__chevron {
  flex: none;
  color: var(--ui-text-muted);
  font-size: 20px;
}

.ui-list-row__check {
  flex: none;
  color: var(--ui-accent);
  font-size: 22px;
}
</style>
