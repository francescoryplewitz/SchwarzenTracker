<template>
  <div
    class="ui-bar-chart"
    data-test="ui-bar-chart"
  >
    <div
      v-if="bars.length === 0"
      class="ui-bar-chart__empty"
      data-test="ui-bar-chart-empty"
    >
      {{ emptyText }}
    </div>
    <svg
      v-else
      :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
      class="ui-bar-chart__svg"
      role="img"
      :aria-label="ariaLabel"
      data-test="ui-bar-chart-svg"
    >
      <line
        :x1="SIDE"
        :x2="WIDTH - SIDE"
        :y1="BOTTOM"
        :y2="BOTTOM"
        class="ui-bar-chart__baseline"
      />
      <g
        v-if="goalLine"
        data-test="ui-bar-chart-goal"
      >
        <line
          :x1="SIDE"
          :x2="WIDTH - SIDE"
          :y1="goalLine.y"
          :y2="goalLine.y"
          class="ui-bar-chart__goal"
          data-test="ui-bar-chart-goal-line"
        />
        <text
          :x="WIDTH - SIDE"
          :y="goalLine.y - 4"
          text-anchor="end"
          class="ui-bar-chart__goal-label"
          data-test="ui-bar-chart-goal-label"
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
          class="ui-bar-chart__bar"
          :class="bar.classes"
          :data-test="`ui-bar-chart-bar-${bar.key}`"
        />
        <text
          v-if="bar.highlighted"
          :x="bar.x"
          :y="BOTTOM - bar.height - 6"
          text-anchor="middle"
          class="ui-bar-chart__value ui-num"
          data-test="ui-bar-chart-value"
        >{{ formatNumber(bar.value) }}</text>
        <text
          v-if="bar.labeled"
          :x="bar.x"
          :y="HEIGHT - 4"
          text-anchor="middle"
          class="ui-bar-chart__axis ui-num"
          :class="{ 'ui-bar-chart__axis--highlight': bar.highlighted }"
        >{{ bar.label }}</text>
      </g>
    </svg>
  </div>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { useUiFormat } from '../../composables/useUiFormat.js'
import { labelStep } from './chartMath.js'

const WIDTH = 320
const HEIGHT = 146
const SIDE = 4
const TOP = 20
const BOTTOM = 124
const BAR_WIDTH = 14

export default defineComponent({
  name: 'UiBarChart',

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
      const step = labelStep(props.bars.length, 8)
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
            'ui-bar-chart__bar--highlight': highlighted,
            'ui-bar-chart__bar--reached': !highlighted && props.goal !== null && bar.value >= props.goal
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
.ui-bar-chart {
  color: var(--ui-text);
  font-family: var(--ui-font-family);
}

.ui-bar-chart__empty {
  display: grid;
  place-items: center;
  min-height: 120px;
  padding: var(--ui-space-4);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-14);
  text-align: center;
}

.ui-bar-chart__svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}

.ui-bar-chart__baseline {
  stroke: var(--ui-line);
  stroke-width: 1;
}

.ui-bar-chart__goal {
  stroke: var(--ui-text-muted);
  stroke-width: 1;
  stroke-dasharray: 3 3;
  opacity: 0.7;
}

.ui-bar-chart__goal-label {
  fill: var(--ui-text-muted);
  font-size: var(--ui-font-11);
}

.ui-bar-chart__bar {
  fill: color-mix(in srgb, var(--ui-text-muted) 22%, transparent);
}

.ui-bar-chart__bar--reached {
  fill: color-mix(in srgb, var(--ui-text-muted) 45%, transparent);
}

.ui-bar-chart__bar--highlight {
  fill: var(--ui-accent);
}

.ui-bar-chart__value {
  fill: var(--ui-accent-text);
  font-size: var(--ui-font-12);
}

.ui-bar-chart__axis {
  fill: var(--ui-text-muted);
  font-size: var(--ui-font-11);
  font-weight: var(--ui-weight-regular);
}

.ui-bar-chart__axis--highlight {
  fill: var(--ui-accent-text);
  font-weight: var(--ui-weight-medium);
}
</style>
