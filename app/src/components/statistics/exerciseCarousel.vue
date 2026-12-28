<template>
  <div
    ref="track"
    class="exercise-carousel"
    role="group"
    :aria-label="t('statistics.tabs.exercises')"
    data-test="exercise-carousel"
    @scroll.passive="selectCentered"
  >
    <button
      v-for="({ exercise, stats }, index) in cards"
      :key="exercise.id"
      type="button"
      class="exercise-carousel__card ui-group"
      :class="{ 'exercise-carousel__card--selected': exercise.id === exerciseId }"
      :aria-label="[exercise.name, `${index + 1}/${cards.length}`, ...stats.map(stat => `${stat.value} ${stat.unit}`)].join(', ')"
      :aria-pressed="exercise.id === exerciseId"
      :data-test="`exercise-carousel-${exercise.id}`"
      @click="scrollTo(index, 'smooth')"
    >
      <muscle-figure
        :values="muscleValues(exercise.muscleGroups)"
        :test-id="`exercise-carousel-${exercise.id}-muscles`"
      />
      <span class="exercise-carousel__text">
        <span class="exercise-carousel__head">
          <span class="exercise-carousel__name">{{ exercise.name }}</span>
          <span class="exercise-carousel__label ui-num">{{ index + 1 }}/{{ cards.length }}</span>
        </span>
        <span class="exercise-carousel__stats">
          <span
            v-for="stat in stats"
            :key="stat.key"
            class="exercise-carousel__label"
          >
            <span
              class="exercise-carousel__value ui-num"
              :class="{ 'exercise-carousel__value--sort': stat.key === sort }"
              :data-test="`exercise-carousel-${stat.key}`"
            >{{ stat.value }}</span>
            {{ stat.unit }}
          </span>
        </span>
      </span>
    </button>
  </div>
</template>

<script>
import { computed, defineComponent, onMounted, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useUiFormat } from '@schwarzentracker/ui-kit'
import { muscleValues } from '../exercises/exerciseOptions.js'
import { nearestIndex } from '../display/chartMath.js'
import MuscleFigure from '../display/muscleFigure.vue'

// Exercises of the period side by side: a native scroller that snaps to the cards. The centered card is the chosen one,
// a tap on a neighbour scrolls to it
export default defineComponent({
  name: 'ExerciseCarousel',

  components: { MuscleFigure },

  props: {
    // rankedExercises of statisticsMetrics.js, at least one
    ranking: { type: Array, required: true },
    // Highlighted number: 'workouts' or 'volume'
    sort: { type: String, required: true },
    exerciseId: { type: String, required: true }
  },

  emits: ['update:exerciseId'],

  setup (props, { emit }) {
    const { t } = useI18n()
    const { formatNumber } = useUiFormat()
    const track = useTemplateRef('track')

    const cards = computed(() => props.ranking.map(({ exercise, workouts, sets, volume }) => ({
      exercise,
      stats: [
        { key: 'workouts', value: formatNumber(workouts), unit: t('statistics.training.workoutUnit', workouts) },
        { key: 'sets', value: formatNumber(sets), unit: t('statistics.setUnit', sets) },
        { key: 'volume', value: formatNumber(Math.round(volume)), unit: t('statistics.kg') }
      ]
    })))

    // Scroll positions that center the cards
    const positions = () => [...track.value.children].map(card => card.offsetLeft - (track.value.clientWidth - card.offsetWidth) / 2)

    const scrollTo = (index, behavior) => track.value.scrollTo({ left: positions()[index], behavior })

    const centeredId = () => props.ranking[nearestIndex(positions(), track.value.scrollLeft)].exercise.id

    const selectCentered = () => {
      if (centeredId() !== props.exerciseId) {
        emit('update:exerciseId', centeredId())
      }
    }

    const scrollToSelected = () => scrollTo(props.ranking.findIndex(({ exercise }) => exercise.id === props.exerciseId), 'instant')

    onMounted(scrollToSelected)
    // Another period or order moves the cards, the search chooses one; a swipe selects the centered card itself and goes on
    watch(() => [...props.ranking.map(({ exercise }) => exercise.id), props.exerciseId].join(), () => {
      if (centeredId() !== props.exerciseId) {
        scrollToSelected()
      }
    }, { flush: 'post' })

    return { t, cards, muscleValues, scrollTo, selectCentered }
  }
})
</script>

<style lang="scss">
// Runs to the edges of the screen, the neighbours look in from both sides
.exercise-carousel {
  position: relative;
  display: flex;
  gap: var(--ui-space-small);
  margin: 0 calc(-1 * var(--ui-space-large));
  padding: 0 calc(2 * var(--ui-space-large));
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
}

.exercise-carousel__card {
  display: flex;
  flex: 0 0 100%;
  align-items: center;
  gap: var(--ui-space-large);
  min-width: 0;
  padding: var(--ui-space-small) var(--ui-space-large);
  border: 0;
  color: var(--ui-text);
  font: var(--ui-weight-regular) var(--ui-font-text) var(--ui-font-family);
  text-align: left;
  opacity: 0.5;
  scroll-snap-align: center;
  transition: opacity 0.2s ease;
  cursor: pointer;
}

.exercise-carousel__card--selected {
  box-shadow: inset 0 0 0 1px var(--ui-accent);
  opacity: 1;
}

.exercise-carousel__text {
  flex: 1;
  min-width: 0;
}

.exercise-carousel__head,
.exercise-carousel__stats {
  display: flex;
  justify-content: space-between;
  gap: var(--ui-space-small);
}

.exercise-carousel__name {
  overflow: hidden;
  font-weight: var(--ui-weight-medium);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.exercise-carousel__label {
  color: var(--ui-text-muted);
}

.exercise-carousel__value {
  display: block;
  color: var(--ui-text);
  font-size: var(--ui-font-title);
  line-height: 1.2;
}

.exercise-carousel__value--sort {
  color: var(--ui-accent-text);
}
</style>
