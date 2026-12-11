<template>
  <ui-sheet
    :model-value="modelValue"
    :title="t('plans.create.title')"
    :close-label="t('plans.close')"
    test-id="plan-create-sheet"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <ui-text-input
      v-model="name"
      :label="t('plans.create.name')"
      :error-message="nameError"
      test-id="plan-create-name"
      @update:model-value="nameError = ''"
    />
    <template #footer>
      <ui-action-button
        :label="t('plans.create.submit')"
        block
        :loading="saving"
        data-test="plan-create-submit"
        @click="create"
      />
    </template>
  </ui-sheet>
</template>

<script>
import { defineComponent, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiActionButton, UiSheet, UiTextInput } from '@schwarzentracker/ui-kit'
import { rules, validate } from '@schwarzentracker/ui-kit/validation'
import { createPlan } from '../../plans/planStore.js'

export default defineComponent({
  name: 'PlanCreateSheet',

  components: { UiActionButton, UiSheet, UiTextInput },

  props: {
    modelValue: { type: Boolean, default: false }
  },

  emits: ['update:modelValue', 'created'],

  setup (props, { emit }) {
    const { t } = useI18n()
    const name = ref('')
    const nameError = ref('')
    const saving = ref(false)

    const create = async () => {
      const result = validate(name.value.trim(), [rules.required(t('plans.create.nameRequired'))])
      nameError.value = result === true ? '' : result
      if (saving.value || nameError.value) {
        return
      }
      saving.value = true
      const plan = await createPlan({ name: name.value.trim() })
      saving.value = false
      name.value = ''
      emit('update:modelValue', false)
      emit('created', plan)
    }

    return { t, name, nameError, saving, create }
  }
})
</script>
