<template>
  <!-- Row and sheet without wrapper, so UiListGroup keeps its separators between the rows; a single choice is always a row -->
  <ui-list-row
    v-if="appearance === 'row' || !multiple"
    v-bind="$attrs"
    class="ui-select-field ui-select-field--row"
    :class="{ 'ui-select-field--error': errorMessage !== '' }"
    :label="label"
    :icon="icon"
    :description="errorMessage || (pending ? undefined : rowValue) || undefined"
    chevron
    :clickable="!disable"
    :test-id="testId"
    @click="openSheet"
  >
    <template
      v-if="pending"
      #end
    >
      <q-spinner
        class="ui-select-field__pending"
        :data-test="`${testId}-pending`"
      />
    </template>
  </ui-list-row>
  <ui-field-frame
    v-else
    v-bind="$attrs"
    class="ui-select-field"
    :label="label"
    :input-id="inputId"
    :error-message="errorMessage"
    :test-id="testId"
  >
    <div
      class="ui-select-field__chips"
      :class="{ 'ui-select-field__chips--disabled': disable }"
      :data-test="testId"
    >
      <ui-choice-chip
        v-for="option in selectedOptions"
        :key="option.value"
        selected
        :label="option.label"
        :data-test="`${testId}-chip-${option.value}`"
        @update:selected="removeValue(option.value)"
      />
      <button
        :id="inputId"
        type="button"
        class="ui-select-field__add"
        :disabled="disable"
        :data-test="`${testId}-add`"
        @click="openSheet"
      >
        <q-icon :name="icons.action.add" />
        {{ addLabel }}
      </button>
      <q-spinner
        v-if="pending"
        class="ui-select-field__pending"
        :data-test="`${testId}-pending`"
      />
    </div>
  </ui-field-frame>
  <ui-sheet
    :model-value="sheetOpen"
    :title="sheetTitle"
    :close-label="closeLabel"
    :test-id="`${testId}-sheet`"
    @update:model-value="closeSheet"
  >
    <ui-search-bar
      v-if="searchable"
      v-model="search"
      class="ui-select-field__search"
      :placeholder="searchPlaceholder"
      :test-id="`${testId}-search`"
    />
    <ui-list-group
      v-if="visibleOptions.length > 0"
      role="listbox"
      :aria-label="sheetTitle"
      :aria-multiselectable="multiple ? 'true' : undefined"
      :data-test="`${testId}-options`"
    >
      <ui-list-row
        v-for="option in visibleOptions"
        :key="option.value"
        role="option"
        :aria-selected="isSelected(option.value) ? 'true' : 'false'"
        :label="option.label"
        :description="option.meta"
        :class="{ 'ui-select-field__option--selected': isSelected(option.value) }"
        :test-id="`${testId}-option-${option.value}`"
        @click="pick(option.value)"
      >
        <template #end>
          <q-icon
            class="ui-select-field__check"
            :class="{ 'ui-select-field__check--visible': isSelected(option.value) }"
            :name="icons.form.check"
            :data-test="`${testId}-option-${option.value}-check`"
          />
        </template>
      </ui-list-row>
    </ui-list-group>
    <p
      v-else
      class="ui-select-field__empty"
      :data-test="`${testId}-empty`"
    >
      {{ emptyText }}
    </p>
  </ui-sheet>
</template>

<script>
import { computed, defineComponent, ref, useId } from 'vue'
import { icons } from '../../constants/icons.js'
import UiFieldFrame from '../inputs/uiFieldFrame.vue'
import UiChoiceChip from '../actions/uiChoiceChip.vue'
import UiListGroup from '../surfaces/uiListGroup.vue'
import UiListRow from '../surfaces/uiListRow.vue'
import UiSheet from '../surfaces/uiSheet.vue'
import UiSearchBar from './uiSearchBar.vue'

const sameValues = (first, second) => first.length === second.length && first.every(value => second.includes(value))

export default defineComponent({
  name: 'UiSelectField',

  components: { UiChoiceChip, UiFieldFrame, UiListGroup, UiListRow, UiSearchBar, UiSheet },

  // Two root nodes (field or row plus sheet): attributes go to the visible field
  inheritAttrs: false,

  props: {
    // A single value, or an array of values with multiple
    modelValue: { type: [String, Number, Array], default: null },
    label: { type: String, required: true },
    options: { type: Array, required: true },
    multiple: { type: Boolean, default: false },
    // Only for multiple: 'field' shows the chosen values as chips, 'row' as a list row for UiListGroup; a single choice is always a row
    appearance: {
      type: String,
      default: 'field',
      validator: value => ['field', 'row'].includes(value)
    },
    // Only used for the row
    icon: { type: String, default: undefined },
    searchable: { type: Boolean, default: false },
    sheetTitle: { type: String, required: true },
    closeLabel: { type: String, required: true },
    emptyText: { type: String, required: true },
    // Only used with searchable
    searchPlaceholder: { type: String, default: undefined },
    // Only used with multiple
    addLabel: { type: String, default: undefined },
    disable: { type: Boolean, default: false },
    // Shows a spinner while the parent saves, e.g. from useFieldPatch().bind
    pending: { type: Boolean, default: false },
    errorMessage: { type: String, default: '' },
    testId: { type: String, default: 'ui-select-field' }
  },

  emits: ['update:modelValue', 'commit'],

  setup (props, { emit }) {
    const inputId = useId()
    const sheetOpen = ref(false)
    const search = ref('')
    let valueAtOpen = null

    const isSelected = value => (props.multiple ? props.modelValue.includes(value) : props.modelValue === value)
    const selectedLabel = computed(() => props.options.find(option => option.value === props.modelValue)?.label ?? '')
    const selectedOptions = computed(() => props.options.filter(option => props.modelValue.includes(option.value)))
    const rowValue = computed(() => (props.multiple
      ? selectedOptions.value.map(option => option.label).join(', ')
      : selectedLabel.value))
    const visibleOptions = computed(() => {
      const query = search.value.toLowerCase()
      return props.options.filter(option => option.label.toLowerCase().includes(query))
    })

    const openSheet = () => {
      search.value = ''
      valueAtOpen = props.modelValue
      sheetOpen.value = true
    }

    // Multiple choices are committed together once the sheet closes
    const closeSheet = () => {
      sheetOpen.value = false
      if (props.multiple && !sameValues(valueAtOpen, props.modelValue)) {
        emit('commit')
      }
    }

    const toggleValue = (value) => {
      emit('update:modelValue', isSelected(value)
        ? props.modelValue.filter(selected => selected !== value)
        : [...props.modelValue, value])
    }

    const pick = (value) => {
      if (props.multiple) {
        toggleValue(value)
        return
      }
      sheetOpen.value = false
      if (value !== props.modelValue) {
        emit('update:modelValue', value)
        emit('commit')
      }
    }

    const removeValue = (value) => {
      if (props.disable) {
        return
      }
      emit('update:modelValue', props.modelValue.filter(selected => selected !== value))
      emit('commit')
    }

    return {
      icons,
      inputId,
      sheetOpen,
      search,
      isSelected,
      selectedOptions,
      rowValue,
      visibleOptions,
      openSheet,
      closeSheet,
      pick,
      removeValue
    }
  }
})
</script>

<style lang="scss">
.ui-select-field__chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-small);
  box-sizing: border-box;
  min-height: 48px;
  padding: var(--ui-space-small);
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius);
  background: var(--ui-surface);
}

.ui-select-field__chips--disabled {
  opacity: 0.6;
  pointer-events: none;
}

.ui-select-field__add {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-small);
  height: 32px;
  padding: 0 var(--ui-space-small);
  border: 1px dashed var(--ui-line-strong);
  position: relative;
  border-radius: var(--ui-radius);
  background: transparent;
  color: var(--ui-accent-text);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
  cursor: pointer;

  .q-icon {
    font-size: 16px;
  }

  // Extends the hit area to the 44px touch minimum without growing the chip
  &::after {
    content: '';
    position: absolute;
    inset: -6px 0;
  }

  &:focus-visible {
    outline: 2px solid var(--ui-accent);
    outline-offset: 2px;
  }
}

.ui-select-field--error .ui-list-row__description {
  color: var(--ui-negative);
}

.ui-select-field__pending {
  margin-left: auto;
  color: var(--ui-text-muted);
  font-size: 20px;
}

.ui-field--error .ui-select-field__chips {
  border-color: var(--ui-negative);
  background: var(--ui-negative-soft);
}

.ui-select-field__search {
  margin-bottom: var(--ui-space-large);
}

// Selected options show only the check and an accent label, no row tint (UI-03)
.ui-select-field__option--selected .ui-list-row__label {
  color: var(--ui-accent-text);
}

.ui-select-field__check {
  flex: none;
  color: var(--ui-accent-text);
  font-size: 22px;
  visibility: hidden;
}

.ui-select-field__check--visible {
  visibility: visible;
}

.ui-select-field__empty {
  margin: var(--ui-space-large) var(--ui-space-small);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
  text-align: center;
}
</style>
