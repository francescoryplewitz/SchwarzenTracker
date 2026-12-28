<template>
  <chart-frame
    v-model:selected-index="selectedIndex"
    :points="points"
    :ticks="ticks.map(value => ({ y: yOf(value, ticks), text: formatNumber(value) }))"
    :left="left"
    :values="[{ key: 'value', text: formatNumber(bars[selectedIndex].value), unit: unitOf(bars[selectedIndex].value) }]"
    :aria-label="ariaLabel"
  >
    <rect
      v-for="(bar, index) in bars"
      :key="bar.key"
      :x="points[index].x - barWidth / 2"
      :y="yOf(bar.value, ticks)"
      :width="barWidth"
      :height="CHART.bottom - yOf(bar.value, ticks)"
      rx="4"
      class="bar-chart__bar"
      :class="{ 'bar-chart__bar--selected': index === selectedIndex }"
      :data-test="`bar-chart-bar-${bar.key}`"
    />
  </chart-frame>
</template>

<script>
import { computed, defineComponent, ref, watch } from 'vue'
import { useUiFormat } from '@schwarzentracker/ui-kit'
import { CHART, niceTicks, plotLeft, yOf } from './chartMath.js'
import ChartFrame from './chartFrame.vue'

const MAX_BAR_WIDTH = 22

export default defineComponent({
  name: 'BarChart',

  components: { ChartFrame },

  props: {
    // At least one [{ key, label, when, value }], label for the axis, when as lines of the selection (ChartFrame)
    bars: { type: Array, required: true },
    // Value → unit behind it, e.g. "Workout" or "Workouts"
    unitOf: { type: Function, required: true },
    ariaLabel: { type: String, required: true }
  },

  setup (props) {
    const { formatNumber } = useUiFormat()
    const selectedIndex = ref(props.bars.length - 1)

    const ticks = computed(() => niceTicks(0, Math.max(...props.bars.map(bar => bar.value)), { integer: true }))
    const left = computed(() => plotLeft(ticks.value.map(value => formatNumber(value))))
    const slot = computed(() => (CHART.width - left.value) / props.bars.length)
    const barWidth = computed(() => Math.min(MAX_BAR_WIDTH, slot.value * 0.64))
    const points = computed(() => props.bars.map(({ label, when }, index) => ({ label, when, x: left.value + slot.value * (index + 0.5) })))

    // Another period starts at the latest bar again, new values of the same weeks (sync, other muscle) keep the selection;
    // before the render, which reads the selected bar
    watch(() => props.bars.map(bar => bar.key).join(), () => { selectedIndex.value = props.bars.length - 1 }, { flush: 'sync' })

    return { CHART, yOf, formatNumber, selectedIndex, ticks, left, barWidth, points }
  }
})
</script>

<style lang="scss">
.bar-chart__bar {
  fill: color-mix(in srgb, var(--ui-text-muted) 30%, var(--ui-surface));
}

.bar-chart__bar--selected {
  fill: var(--ui-accent);
}
</style>
