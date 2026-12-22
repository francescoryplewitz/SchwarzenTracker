<template>
  <ui-sheet
    :model-value="modelValue"
    :title="t('exercises.create.title')"
    :close-label="t('exercises.close')"
    test-id="exercise-create-sheet"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <ui-text-input
      v-model="name"
      :label="t('exercises.create.name')"
      :error-message="nameError"
      test-id="exercise-create-name"
      @update:model-value="nameError = ''"
    />
    <ui-list-group class="ui-mt-large">
      <ui-select-field
        v-model="category"
        :icon="icons.tracker.category"
        :label="t('exercises.create.category')"
        :options="categoryOptions"
        :sheet-title="t('exercises.create.category')"
        :close-label="t('exercises.close')"
        :empty-text="t('exercises.noOptions')"
        :error-message="categoryError"
        test-id="exercise-create-category"
        @update:model-value="categoryError = ''"
      />
      <ui-select-field
        v-model="laterality"
        :icon="icons.tracker.exercise"
        :label="t('exercises.create.laterality')"
        :options="lateralityOptions"
        :sheet-title="t('exercises.create.laterality')"
        :close-label="t('exercises.close')"
        :empty-text="t('exercises.noOptions')"
        test-id="exercise-create-laterality"
      />
    </ui-list-group>
    <template #footer>
      <ui-action-button
        :label="t('exercises.create.submit')"
        block
        :loading="saving"
        data-test="exercise-create-submit"
        @click="create"
      />
    </template>
  </ui-sheet>
</template>

<script>
import { computed, defineComponent, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiActionButton, UiListGroup, UiSelectField, UiSheet, UiTextInput, icons } from '@schwarzentracker/ui-kit'
import { rules, validate } from '@schwarzentracker/ui-kit/validation'
import { createExercise } from '../../exercises/exerciseStore.js'
import { categories, lateralities, toOptions } from './exerciseOptions.js'

const message = result => (result === true ? '' : result)

export default defineComponent({
  name: 'ExerciseCreateSheet',

  components: { UiActionButton, UiListGroup, UiSelectField, UiSheet, UiTextInput },

  props: {
    modelValue: { type: Boolean, default: false }
  },

  emits: ['update:modelValue', 'created'],

  setup (props, { emit }) {
    const { t } = useI18n()
    const name = ref('')
    const category = ref(null)
    const laterality = ref('EITHER')
    const nameError = ref('')
    const categoryError = ref('')
    const saving = ref(false)
    const categoryOptions = computed(() => toOptions(t, 'categories', categories))
    const lateralityOptions = computed(() => toOptions(t, 'laterality', lateralities))

    const create = async () => {
      nameError.value = message(validate(name.value, [rules.required(t('exercises.create.nameRequired'))]))
      categoryError.value = message(validate(category.value, [rules.required(t('exercises.create.categoryRequired'))]))
      if (saving.value || nameError.value || categoryError.value) {
        return
      }
      saving.value = true
      const exercise = await createExercise({ name: name.value.trim(), category: category.value, laterality: laterality.value })
      saving.value = false
      name.value = ''
      category.value = null
      laterality.value = 'EITHER'
      emit('update:modelValue', false)
      emit('created', exercise)
    }

    return { t, icons, name, category, laterality, nameError, categoryError, saving, categoryOptions, lateralityOptions, create }
  }
})
</script>
