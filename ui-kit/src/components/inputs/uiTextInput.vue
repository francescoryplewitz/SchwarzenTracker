<template>
  <ui-field-frame
    class="ui-text-input"
    :label="label"
    :input-id="inputId"
    :error-message="shownError"
    :test-id="testId"
  >
    <template #default="{ aria }">
      <q-input
        v-bind="aria"
        :for="inputId"
        :model-value="modelValue"
        borderless
        hide-bottom-space
        :placeholder="placeholder"
        :disable="disable"
        :loading="pending"
        :autogrow="autogrow"
        :data-test="testId"
        @update:model-value="updateValue"
        @blur="commitValue"
        @keydown.enter="commitOnEnter"
      >
        <template
          v-if="shownError !== '' && !pending"
          #append
        >
          <q-icon :name="icons.status.error" />
        </template>
      </q-input>
    </template>
  </ui-field-frame>
</template>

<script>
import { computed, defineComponent, ref, useId } from 'vue'
import { icons } from '../../constants/icons.js'
import { validate } from '../../validation.js'
import UiFieldFrame from './uiFieldFrame.vue'

export default defineComponent({
  name: 'UiTextInput',

  components: { UiFieldFrame },

  props: {
    modelValue: { type: String, default: '' },
    label: { type: String, required: true },
    placeholder: { type: String, default: '' },
    rules: { type: Array, default: () => [] },
    errorMessage: { type: String, default: '' },
    pending: { type: Boolean, default: false },
    disable: { type: Boolean, default: false },
    autogrow: { type: Boolean, default: false },
    testId: { type: String, default: 'ui-text-input' }
  },

  emits: ['update:modelValue', 'commit'],

  setup (props, { emit }) {
    const inputId = useId()
    const editing = ref(false)
    const ruleMessage = ref('')
    const shownError = computed(() => props.errorMessage || ruleMessage.value)

    const updateValue = (value) => {
      editing.value = true
      ruleMessage.value = ''
      emit('update:modelValue', value)
    }

    const commitValue = () => {
      if (!editing.value) {
        return
      }
      const result = validate(props.modelValue, props.rules)
      ruleMessage.value = result === true ? '' : result
      if (result !== true) {
        return
      }
      editing.value = false
      emit('commit')
    }

    // A growing text area keeps Enter for line breaks and commits on blur only
    const commitOnEnter = () => {
      if (!props.autogrow) {
        commitValue()
      }
    }

    return { icons, inputId, shownError, updateValue, commitValue, commitOnEnter }
  }
})
</script>
