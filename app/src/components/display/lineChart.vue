<template>
  <chart-frame
    v-model:selected-index="selectedIndex"
    :points="framePoints"
    :ticks="ticks.map(value => ({ y: yOf(value, ticks), text: formatNumber(value) }))"
    :left="left"
    :values="values"
    :aria-label="ariaLabel"
  >
    <g
      v-for="line in lines"
      :key="line.key"
      class="line-chart__series"
      :class="{ 'line-chart__series--muted': line.muted }"
    >
      <path
        :d="linePath(line.dots)"
        class="line-chart__line"
        data-test="line-chart-line"
      />
      <template v-if="!line.muted && points.length <= MAX_DOTS">
        <circle
          v-for="dot in line.dots"
          :key="dot.x"
          :cx="dot.x"
          :cy="dot.y"
          r="2.5"
          class="line-chart__dot"
        />
      </template>
      <circle
        :cx="line.dots[selectedIndex].x"
        :cy="line.dots[selectedIndex].y"
        r="5"
        class="line-chart__dot line-chart__dot--selected"
        data-test="line-chart-selected-dot"
      />
    </g>
  </chart-frame>
</template>

<script>
import { computed, defineComponent, ref, watch } from 'vue'
import { useUiFormat } from '@schwarzentracker/ui-kit'
import { CHART, linePath, niceTicks, plotLeft, scaleLinear, yOf } from './chartMath.js'
import ChartFrame from './chartFrame.vue'

// More dots would cover the line
const MAX_DOTS = 30
// Distance of the outer points to the edges of the plot
const INSET = 8

export default defineComponent({
  name: 'LineChart',

  components: { ChartFrame },

  props: {
    // At least one [{ label, when }], label for the axis, when as lines of the selection (ChartFrame)
    points: { type: Array, required: true },
    // [{ key, label, muted?, values, units }] one value and its unit per point; muted is the dashed second line
    series: { type: Array, required: true },
    ariaLabel: { type: String, required: true }
  },

  setup (props) {
    const { formatNumber } = useUiFormat()
    const selectedIndex = ref(props.points.length - 1)

    const allValues = computed(() => props.series.flatMap(item => item.values))
    const ticks = computed(() => niceTicks(Math.min(...allValues.value), Math.max(...allValues.value)))
    const left = computed(() => plotLeft(ticks.value.map(value => formatNumber(value))))

    // A single point stands in the middle
    const xOf = index => (props.points.length === 1
      ? (left.value + CHART.width) / 2
      : scaleLinear(index, [0, props.points.length - 1], [left.value + INSET, CHART.width - INSET]))
    const framePoints = computed(() => props.points.map((point, index) => ({ ...point, x: xOf(index) })))
    const lines = computed(() => props.series.map(({ key, muted, values }) => ({
      key, muted, dots: values.map((value, index) => ({ x: xOf(index), y: yOf(value, ticks.value) }))
    })))
    const values = computed(() => props.series.map(({ key, label, muted, values, units }) => ({
      key, label, muted, text: formatNumber(values[selectedIndex.value]), unit: units[selectedIndex.value]
    })))

    // Other dates start at the latest point again, a sync without new workouts keeps the selection; before the render, which
    // reads the selected point
    watch(() => props.points.map(point => point.when).join(), () => { selectedIndex.value = props.points.length - 1 }, { flush: 'sync' })

    return { MAX_DOTS, linePath, yOf, formatNumber, selectedIndex, ticks, left, framePoints, lines, values }
  }
})
</script>

<style lang="scss">
.line-chart__series {
  --line-chart-color: var(--ui-accent);
}

.line-chart__series--muted {
  --line-chart-color: var(--ui-text-muted);
}

.line-chart__line {
  fill: none;
  stroke: var(--line-chart-color);
  stroke-width: 2;
  stroke-linejoin: round;
  stroke-linecap: round;

  .line-chart__series--muted & {
    stroke-width: 1.5;
    stroke-dasharray: 4 4;
  }
}

.line-chart__dot {
  fill: var(--ui-surface);
  stroke: var(--line-chart-color);
  stroke-width: 1.5;
}

.line-chart__dot--selected {
  fill: var(--line-chart-color);
  stroke: var(--ui-surface);
}
</style>
