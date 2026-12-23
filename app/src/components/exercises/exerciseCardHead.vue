<template>
  <div class="exercise-card-head">
    <button
      type="button"
      class="exercise-card-head__main"
      :class="{ 'exercise-card-head__main--done': done }"
      :aria-expanded="expanded"
      :data-test="testId"
      @click="$emit('toggle')"
    >
      <span class="exercise-card-head__position ui-num">
        <ui-icon
          v-if="done"
          class="exercise-card-head__check"
          :name="icons.status.positive"
          :data-test="`${testId}-icon`"
        />
        <span
          v-else
          :data-test="`${testId}-number`"
        >{{ position }}</span>
      </span>
      <span class="exercise-card-head__figure">
        <muscle-map
          v-if="exercise"
          mini
          :labels="muscleLabels(t)"
          :aria-label="t('exercises.detail.muscleMap')"
          :front-label="t('exercises.detail.front')"
          :back-label="t('exercises.detail.backSide')"
          :values="muscleValues"
          :test-id="`${testId}-muscles`"
        />
      </span>
      <span class="exercise-card-head__text">
        <span class="exercise-card-head__name">
          <span :data-test="`${testId}-label`">{{ name }}</span>
          <slot name="badge" />
        </span>
        <span
          class="exercise-card-head__meta"
          :data-test="`${testId}-description`"
        >
          <slot name="meta" />
        </span>
      </span>
    </button>
    <slot name="menu" />
  </div>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiIcon, icons } from '@schwarzentracker/ui-kit'
import MuscleMap from '../display/muscleMap.vue'
import { muscleLabels } from './exerciseOptions.js'

// Head of an exercise card in UiSortableList (plan and running workout): number (a check once done), mini muscle
// figure, name with badges, a muted line and the menu of the card; tapping it emits `toggle`
export default defineComponent({
  name: 'ExerciseCardHead',

  components: { UiIcon, MuscleMap },

  props: {
    position: { type: Number, required: true },
    name: { type: String, required: true },
    // null for an exercise that is gone: no figure
    exercise: { type: Object, default: null },
    done: { type: Boolean, default: false },
    expanded: { type: Boolean, required: true },
    testId: { type: String, required: true }
  },

  emits: ['toggle'],

  setup (props) {
    const { t } = useI18n()
    const muscleValues = computed(() => Object.fromEntries(props.exercise.muscleGroups.map(key => [key, 1])))

    return { t, icons, muscleValues, muscleLabels }
  }
})
</script>

<style lang="scss">
.exercise-card-head {
  display: flex;
  align-items: center;
  min-width: 0;
}

.exercise-card-head__main {
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--ui-space-small);
  min-width: 0;
  padding: var(--ui-space-small) 0 var(--ui-space-small) var(--ui-space-large);
  border: 0;
  background: none;
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
  text-align: left;
  cursor: pointer;
}

.exercise-card-head__main--done {
  color: var(--ui-text-muted);
}

.exercise-card-head__position {
  flex: none;
  width: 24px;
  text-align: center;
}

.exercise-card-head__check {
  color: var(--ui-positive);
  font-size: 22px;
}

// Keeps its place for an exercise that is gone, so the names stay in one line
.exercise-card-head__figure {
  flex: none;
  width: 44px;
}

.exercise-card-head__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.exercise-card-head__name,
.exercise-card-head__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 var(--ui-space-small);
}

.exercise-card-head__meta {
  color: var(--ui-text-muted);
}
</style>
