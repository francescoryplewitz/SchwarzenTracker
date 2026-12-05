<template>
  <ui-sheet
    :model-value="modelValue"
    title="Muskelgruppe wählen"
    subtitle="Filtert die Übungsliste"
    close-label="Schließen"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <q-input
      v-model="search"
      dense
      borderless
      class="surfaces-muscle-sheet__search"
      placeholder="Muskelgruppe suchen"
    >
      <template #prepend>
        <q-icon :name="icons.form.search" />
      </template>
    </q-input>
    <ui-list-group>
      <ui-list-row
        v-for="muscle in visibleMuscles"
        :key="muscle.label"
        :label="muscle.label"
        :value="`${muscle.count} Übungen`"
        :selected="muscle.label === selected"
        @click="$emit('select', muscle.label)"
      >
        <template #end>
          <q-icon
            v-if="muscle.label === selected"
            class="surfaces-muscle-sheet__check"
            :name="icons.form.check"
          />
        </template>
      </ui-list-row>
    </ui-list-group>
  </ui-sheet>
</template>

<script>
import { computed, defineComponent, ref } from 'vue'
import { icons } from '../../src/constants/icons.js'
import { UiListGroup, UiListRow, UiSheet } from '../../src/components/surfaces/index.js'

const muscles = [
  { label: 'Brust', count: 24 },
  { label: 'Rücken', count: 31 },
  { label: 'Schultern', count: 18 },
  { label: 'Beine', count: 27 },
  { label: 'Bizeps', count: 11 },
  { label: 'Trizeps', count: 12 }
]

export default defineComponent({
  name: 'SurfacesMuscleSheet',
  components: { UiListGroup, UiListRow, UiSheet },
  props: {
    modelValue: { type: Boolean, required: true },
    selected: { type: String, required: true }
  },
  emits: ['update:modelValue', 'select'],
  setup () {
    const search = ref('')
    const visibleMuscles = computed(() => muscles.filter(muscle => muscle.label.toLowerCase().includes(search.value.toLowerCase())))

    return { icons, search, visibleMuscles }
  }
})
</script>

<style lang="scss">
.surfaces-muscle-sheet__search {
  margin-bottom: var(--ui-space-3);
  padding: 0 var(--ui-space-3);
  border-radius: var(--ui-radius-button);
  background: color-mix(in srgb, var(--ui-text-muted) 14%, transparent);

  .q-field__native,
  .q-field__prepend {
    color: var(--ui-text);
  }
}

.surfaces-muscle-sheet__check {
  color: var(--ui-accent-text);
  font-size: 22px;
}
</style>
