<template>
  <div
    class="bar-chart"
    data-test="bar-chart"
  >
    <div
      v-if="bars.length === 0"
      class="bar-chart__empty"
      data-test="bar-chart-empty"
    >
      {{ emptyText }}
    </div>
    <svg
      v-else
      :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
      class="bar-chart__svg"
      role="img"
      :aria-label="ariaLabel"
      data-test="bar-chart-svg"
    >
      <line
        :x1="SIDE"
        :x2="WIDTH - SIDE"
        :y1="BOTTOM"
        :y2="BOTTOM"
        class="bar-chart__baseline"
      />
      <g
        v-if="goalLine"
        data-test="bar-chart-goal"
      >
        <line
          :x1="SIDE"
          :x2="WIDTH - SIDE"
          :y1="goalLine.y"
          :y2="goalLine.y"
          class="bar-chart__goal"
          data-test="bar-chart-goal-line"
        />
        <text
          :x="WIDTH - SIDE"
          :y="goalLine.y - 4"
          text-anchor="end"
          class="bar-chart__goal-label"
          data-test="bar-chart-goal-label"
        >{{ goalLabel }}</text>
      </g>
      <g
        v-for="bar in barItems"
        :key="bar.key"
      >
        <rect
          :x="bar.x - bar.width / 2"
          :y="BOTTOM - bar.height"
          :width="bar.width"
          :height="bar.height"
          rx="4"
          class="bar-chart__bar"
          :class="bar.classes"
          :data-test="`bar-chart-bar-${bar.key}`"
        />
        <text
          v-if="bar.highlighted"
          :x="bar.x"
          :y="BOTTOM - bar.height - 6"
          text-anchor="middle"
          class="bar-chart__value ui-num"
          data-test="bar-chart-value"
        >{{ formatNumber(bar.value) }}</text>
        <text
          v-if="bar.labeled"
          :x="bar.x"
          :y="HEIGHT - 4"
          text-anchor="middle"
          class="bar-chart__axis ui-num"
          :class="{ 'bar-chart__axis--highlight': bar.highlighted }"
        >{{ bar.label }}</text>
      </g>
    </svg>
  </div>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { useUiFormat } from '@schwarzentracker/ui-kit'
import { labelStep } from './chartMath.js'

const WIDTH = 320
const HEIGHT = 146
const SIDE = 4
const TOP = 20
const BOTTOM = 124
const BAR_WIDTH = 14

export default defineComponent({
  name: 'BarChart',

  props: {
    bars: { type: Array, required: true },
    highlightKey: { type: [String, Number], default: null },
    goal: { type: Number, default: null },
    goalLabel: { type: String, default: '' },
    emptyText: { type: String, required: true },
    // Text summary of the bars for screen readers
    ariaLabel: { type: String, required: true }
  },

  setup (props) {
    const { formatNumber } = useUiFormat()
    // Highest bar or goal fills the plot; || 1 keeps an all-zero chart flat instead of NaN
    const maxValue = computed(() => Math.max(...props.bars.map(bar => bar.value), props.goal ?? 0) || 1)
    const heightOf = value => value / maxValue.value * (BOTTOM - TOP)

    const barItems = computed(() => {
      const slot = (WIDTH - 2 * SIDE) / props.bars.length
      // Narrower bars and every n-th label keep many weeks legible; the labels count from the highlighted bar,
      // so its label always shows without a neighbour
      const width = Math.min(BAR_WIDTH, slot * 0.6)
      const step = labelStep(props.bars.length)
      const anchor = Math.max(props.bars.findIndex(bar => bar.key === props.highlightKey), 0)
      return props.bars.map((bar, index) => {
        const highlighted = bar.key === props.highlightKey
        return {
          ...bar,
          highlighted,
          labeled: Math.abs(index - anchor) % step === 0,
          width,
          x: SIDE + slot * (index + 0.5),
          height: heightOf(bar.value),
          classes: {
            'bar-chart__bar--highlight': highlighted,
            'bar-chart__bar--reached': !highlighted && props.goal !== null && bar.value >= props.goal
          }
        }
      })
    })

    const goalLine = computed(() => (props.goal === null ? null : { y: BOTTOM - heightOf(props.goal) }))

    return { WIDTH, HEIGHT, SIDE, BOTTOM, barItems, goalLine, formatNumber }
  }
})
</script>

<style lang="scss">
.bar-chart {
  color: var(--ui-text);
  font-family: var(--ui-font-family);
}

.bar-chart__empty {
  display: grid;
  place-items: center;
  min-height: 120px;
  padding: var(--ui-space-large);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
  text-align: center;
}

.bar-chart__svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}

.bar-chart__baseline {
  stroke: var(--ui-line);
  stroke-width: 1;
}

.bar-chart__goal {
  stroke: var(--ui-text-muted);
  stroke-width: 1;
  stroke-dasharray: 3 3;
  opacity: 0.7;
}

.bar-chart__goal-label {
  fill: var(--ui-text-muted);
  font-size: var(--ui-font-text);
}

.bar-chart__bar {
  fill: color-mix(in srgb, var(--ui-text-muted) 22%, transparent);
}

.bar-chart__bar--reached {
  fill: color-mix(in srgb, var(--ui-text-muted) 45%, transparent);
}

.bar-chart__bar--highlight {
  fill: var(--ui-accent);
}

.bar-chart__value {
  fill: var(--ui-accent-text);
  font-size: var(--ui-font-text);
}

.bar-chart__axis {
  fill: var(--ui-text-muted);
  font-size: var(--ui-font-text);
  font-weight: var(--ui-weight-regular);
}

.bar-chart__axis--highlight {
  fill: var(--ui-accent-text);
  font-weight: var(--ui-weight-medium);
}
</style>
