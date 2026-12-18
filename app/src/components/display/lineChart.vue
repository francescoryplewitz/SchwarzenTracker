<template>
  <div
    class="line-chart"
    data-test="line-chart"
  >
    <div
      v-if="!hasPoints"
      class="line-chart__empty"
      data-test="line-chart-empty"
    >
      {{ emptyText }}
    </div>
    <template v-else>
      <div class="line-chart__legend">
        <span
          v-for="line in lines"
          :key="line.key"
          class="line-chart__legend-item"
          data-test="line-chart-legend-item"
        >
          <i
            class="line-chart__swatch"
            :class="line.classes"
          />
          {{ line.label }}
        </span>
      </div>
      <div class="line-chart__frame">
        <svg
          :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
          class="line-chart__svg"
          role="img"
          :aria-label="ariaLabel"
          data-test="line-chart-svg"
        >
          <g
            v-for="tick in yTicks"
            :key="tick.value"
            data-test="line-chart-tick"
          >
            <line
              :x1="LEFT"
              :x2="WIDTH - RIGHT"
              :y1="tick.y"
              :y2="tick.y"
              class="line-chart__grid"
            />
            <text
              :x="LEFT - 6"
              :y="tick.y + 4"
              text-anchor="end"
              class="line-chart__axis ui-num"
            >{{ tick.text }}</text>
          </g>
          <text
            v-for="xLabel in xAxisLabels"
            :key="xLabel.index"
            :x="xLabel.x"
            :y="HEIGHT - 4"
            text-anchor="middle"
            class="line-chart__axis ui-num"
            data-test="line-chart-x-label"
          >{{ xLabel.text }}</text>
          <line
            v-if="selection"
            :x1="selection.x"
            :x2="selection.x"
            :y1="TOP"
            :y2="BOTTOM"
            class="line-chart__guide"
            data-test="line-chart-guide"
          />
          <g
            v-for="line in lines"
            :key="line.key"
          >
            <path
              :d="line.path"
              class="line-chart__line"
              :class="line.classes"
              data-test="line-chart-line"
            />
            <template v-if="line.accent">
              <circle
                v-for="point in line.points"
                :key="point.index"
                :cx="point.x"
                :cy="point.y"
                r="2.5"
                class="line-chart__dot"
                :class="line.classes"
              />
            </template>
          </g>
          <template v-if="selection">
            <g
              v-for="point in selection.points"
              :key="point.key"
            >
              <circle
                v-if="point.accent"
                :cx="point.x"
                :cy="point.y"
                r="9"
                class="line-chart__halo"
              />
              <circle
                :cx="point.x"
                :cy="point.y"
                :r="point.accent ? 4.5 : 3"
                class="line-chart__selected-dot"
                :class="point.classes"
                data-test="line-chart-selected-dot"
              />
            </g>
          </template>
          <rect
            v-for="slot in slots"
            :key="slot.index"
            :x="slot.x"
            :y="TOP"
            :width="slot.width"
            :height="BOTTOM - TOP"
            class="line-chart__slot"
            :data-test="`line-chart-slot-${slot.index}`"
            @click="$emit('update:selectedIndex', slot.index)"
          />
        </svg>
        <div
          v-if="selection"
          class="line-chart__tooltip"
          :class="`line-chart__tooltip--${selection.anchor}`"
          :style="{ left: `${selection.left}%` }"
          data-test="line-chart-tooltip"
        >
          <span>{{ selection.label }}</span>
          <span
            v-for="point in selection.points"
            :key="point.key"
            class="line-chart__tooltip-value ui-num"
          >
            <i
              class="line-chart__swatch"
              :class="point.classes"
            />
            {{ point.text }}
          </span>
        </div>
      </div>
    </template>
  </div>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { labelStep, linePath, niceTicks, scaleLinear, tooltipAnchor } from './chartMath.js'

const WIDTH = 320
const HEIGHT = 200
const LEFT = 30
const RIGHT = 8
const TOP = 36
const BOTTOM = 176

export default defineComponent({
  name: 'LineChart',

  props: {
    series: { type: Array, required: true },
    xLabels: { type: Array, required: true },
    yUnit: { type: String, required: true },
    valueFormatter: { type: Function, required: true },
    selectedIndex: { type: Number, default: null },
    emptyText: { type: String, required: true },
    // Text summary of the trend for screen readers
    ariaLabel: { type: String, required: true }
  },

  emits: ['update:selectedIndex'],

  setup (props) {
    const allValues = computed(() => props.series.flatMap(item => item.points.map(point => point.y)))
    const hasPoints = computed(() => allValues.value.length > 0)
    const ticks = computed(() => niceTicks(Math.min(...allValues.value), Math.max(...allValues.value)))
    const slotWidth = computed(() => (WIDTH - LEFT - RIGHT) / Math.max(1, props.xLabels.length - 1))

    const xOf = index => LEFT + index * slotWidth.value
    const yOf = value => scaleLinear(value, [ticks.value[0], ticks.value.at(-1)], [BOTTOM, TOP])

    const yTicks = computed(() => ticks.value.map(value => ({ value, y: yOf(value), text: props.valueFormatter(value) })))

    const xAxisLabels = computed(() => {
      const step = labelStep(props.xLabels.length)
      return props.xLabels
        .map((text, index) => ({ text, index, x: xOf(index) }))
        .filter(item => item.index % step === 0)
    })

    const slots = computed(() => props.xLabels.map((_, index) => ({
      index,
      x: xOf(index) - slotWidth.value / 2,
      width: slotWidth.value
    })))

    const lines = computed(() => props.series.map((item, seriesIndex) => {
      const accent = seriesIndex === 0
      const points = item.points.map(point => ({ index: point.x, x: xOf(point.x), y: yOf(point.y), value: point.y }))
      return {
        key: item.key,
        label: item.label,
        accent,
        points,
        path: linePath(points),
        classes: [accent ? 'line-chart--accent' : 'line-chart--muted', `line-chart--${item.style}`]
      }
    }))

    const selectedPoints = index => lines.value.flatMap((line) => {
      const point = line.points.find(item => item.index === index)
      return point
        ? [{ ...point, key: line.key, accent: line.accent, classes: line.classes, text: `${props.valueFormatter(point.value)} ${props.yUnit}` }]
        : []
    })

    const selection = computed(() => {
      if (props.selectedIndex === null) {
        return null
      }
      const x = xOf(props.selectedIndex)
      return {
        x,
        label: props.xLabels[props.selectedIndex],
        points: selectedPoints(props.selectedIndex),
        left: x / WIDTH * 100,
        anchor: tooltipAnchor(x / WIDTH)
      }
    })

    return { WIDTH, HEIGHT, LEFT, RIGHT, TOP, BOTTOM, hasPoints, yTicks, xAxisLabels, slots, lines, selection }
  }
})
</script>

<style lang="scss">
.line-chart {
  color: var(--ui-text);
  font-family: var(--ui-font-family);

  --line-chart-series: var(--ui-text-muted);
}

.line-chart--accent {
  --line-chart-series: var(--ui-accent);
}

.line-chart__empty {
  display: grid;
  place-items: center;
  min-height: 160px;
  padding: var(--ui-space-large);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
  text-align: center;
}

.line-chart__legend {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ui-space-large);
  margin-bottom: var(--ui-space-small);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
}

.line-chart__legend-item {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-small);
}

.line-chart__swatch {
  display: inline-block;
  width: 16px;
  border-top: 2px solid var(--line-chart-series);
}

.line-chart__swatch.line-chart--dashed {
  border-top-style: dashed;
}

.line-chart__frame {
  position: relative;
}

.line-chart__svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}

.line-chart__axis {
  fill: var(--ui-text-muted);
  font-size: var(--ui-font-text);
  font-weight: var(--ui-weight-regular);
}

.line-chart__grid {
  stroke: var(--ui-line);
  stroke-width: 1;
}

.line-chart__guide {
  stroke: var(--ui-text-muted);
  stroke-width: 1;
  stroke-dasharray: 2 3;
  opacity: 0.6;
}

.line-chart__line {
  fill: none;
  stroke: var(--line-chart-series);
  stroke-width: 1.5;
  stroke-linejoin: round;
  stroke-linecap: round;
}

.line-chart__line.line-chart--accent {
  stroke-width: 2;
}

.line-chart__line.line-chart--dashed {
  stroke-dasharray: 4 4;
}

.line-chart__dot,
.line-chart__selected-dot {
  fill: var(--ui-surface);
  stroke: var(--line-chart-series);
  stroke-width: 1.5;
}

.line-chart__selected-dot.line-chart--accent {
  fill: var(--ui-accent);
  stroke: var(--ui-surface);
  stroke-width: 2;
}

.line-chart__halo {
  fill: var(--ui-accent);
  opacity: 0.18;
}

.line-chart__slot {
  fill: transparent;
  cursor: pointer;
}

.line-chart__tooltip {
  position: absolute;
  top: 0;
  display: flex;
  align-items: center;
  gap: var(--ui-space-small);
  padding: var(--ui-space-small) var(--ui-space-small);
  border-radius: var(--ui-radius);
  background: var(--ui-surface);
  box-shadow: var(--ui-glass-shadow);
  font-size: var(--ui-font-text);
  font-weight: var(--ui-weight-medium);
  white-space: nowrap;
  pointer-events: none;
}

.line-chart__tooltip--center {
  transform: translateX(-50%);
}

.line-chart__tooltip--end {
  transform: translateX(-100%);
}

.line-chart__tooltip-value {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-small);

  .line-chart__swatch {
    width: 10px;
  }
}
</style>
