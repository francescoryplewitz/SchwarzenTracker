<template>
  <div
    class="ui-line-chart"
    data-test="ui-line-chart"
  >
    <div
      v-if="!hasPoints"
      class="ui-line-chart__empty"
      data-test="ui-line-chart-empty"
    >
      {{ emptyText }}
    </div>
    <template v-else>
      <div class="ui-line-chart__legend">
        <span
          v-for="line in lines"
          :key="line.key"
          class="ui-line-chart__legend-item"
          data-test="ui-line-chart-legend-item"
        >
          <i
            class="ui-line-chart__swatch"
            :class="line.classes"
          />
          {{ line.label }}
        </span>
      </div>
      <div class="ui-line-chart__frame">
        <svg
          :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
          class="ui-line-chart__svg"
          role="img"
          :aria-label="ariaLabel"
          data-test="ui-line-chart-svg"
        >
          <g
            v-for="tick in yTicks"
            :key="tick.value"
            data-test="ui-line-chart-tick"
          >
            <line
              :x1="LEFT"
              :x2="WIDTH - RIGHT"
              :y1="tick.y"
              :y2="tick.y"
              class="ui-line-chart__grid"
            />
            <text
              :x="LEFT - 6"
              :y="tick.y + 4"
              text-anchor="end"
              class="ui-line-chart__axis ui-num"
            >{{ tick.text }}</text>
          </g>
          <text
            v-for="xLabel in xAxisLabels"
            :key="xLabel.index"
            :x="xLabel.x"
            :y="HEIGHT - 4"
            text-anchor="middle"
            class="ui-line-chart__axis ui-num"
            data-test="ui-line-chart-x-label"
          >{{ xLabel.text }}</text>
          <line
            v-if="selection"
            :x1="selection.x"
            :x2="selection.x"
            :y1="TOP"
            :y2="BOTTOM"
            class="ui-line-chart__guide"
            data-test="ui-line-chart-guide"
          />
          <g
            v-for="line in lines"
            :key="line.key"
          >
            <path
              :d="line.path"
              class="ui-line-chart__line"
              :class="line.classes"
              data-test="ui-line-chart-line"
            />
            <template v-if="line.accent">
              <circle
                v-for="point in line.points"
                :key="point.index"
                :cx="point.x"
                :cy="point.y"
                r="2.5"
                class="ui-line-chart__dot"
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
                class="ui-line-chart__halo"
              />
              <circle
                :cx="point.x"
                :cy="point.y"
                :r="point.accent ? 4.5 : 3"
                class="ui-line-chart__selected-dot"
                :class="point.classes"
                data-test="ui-line-chart-selected-dot"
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
            class="ui-line-chart__slot"
            :data-test="`ui-line-chart-slot-${slot.index}`"
            @click="$emit('update:selectedIndex', slot.index)"
          />
        </svg>
        <div
          v-if="selection"
          class="ui-line-chart__tooltip"
          :class="`ui-line-chart__tooltip--${selection.anchor}`"
          :style="{ left: `${selection.left}%` }"
          data-test="ui-line-chart-tooltip"
        >
          <span>{{ selection.label }}</span>
          <span
            v-for="point in selection.points"
            :key="point.key"
            class="ui-line-chart__tooltip-value ui-num"
          >
            <i
              class="ui-line-chart__swatch"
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
  name: 'UiLineChart',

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
        classes: [accent ? 'ui-line-chart--accent' : 'ui-line-chart--muted', `ui-line-chart--${item.style}`]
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
.ui-line-chart {
  color: var(--ui-text);
  font-family: var(--ui-font-family);

  --ui-line-chart-series: var(--ui-text-muted);
}

.ui-line-chart--accent {
  --ui-line-chart-series: var(--ui-accent);
}

.ui-line-chart__empty {
  display: grid;
  place-items: center;
  min-height: 160px;
  padding: var(--ui-space-4);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-14);
  text-align: center;
}

.ui-line-chart__legend {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ui-space-4);
  margin-bottom: var(--ui-space-1);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-12);
}

.ui-line-chart__legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.ui-line-chart__swatch {
  display: inline-block;
  width: 16px;
  border-top: 2px solid var(--ui-line-chart-series);
}

.ui-line-chart__swatch.ui-line-chart--dashed {
  border-top-style: dashed;
}

.ui-line-chart__frame {
  position: relative;
}

.ui-line-chart__svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}

.ui-line-chart__axis {
  fill: var(--ui-text-muted);
  font-size: var(--ui-font-11);
  font-weight: var(--ui-weight-regular);
}

.ui-line-chart__grid {
  stroke: var(--ui-line);
  stroke-width: 1;
}

.ui-line-chart__guide {
  stroke: var(--ui-text-muted);
  stroke-width: 1;
  stroke-dasharray: 2 3;
  opacity: 0.6;
}

.ui-line-chart__line {
  fill: none;
  stroke: var(--ui-line-chart-series);
  stroke-width: 1.5;
  stroke-linejoin: round;
  stroke-linecap: round;
}

.ui-line-chart__line.ui-line-chart--accent {
  stroke-width: 2;
}

.ui-line-chart__line.ui-line-chart--dashed {
  stroke-dasharray: 4 4;
}

.ui-line-chart__dot,
.ui-line-chart__selected-dot {
  fill: var(--ui-surface);
  stroke: var(--ui-line-chart-series);
  stroke-width: 1.5;
}

.ui-line-chart__selected-dot.ui-line-chart--accent {
  fill: var(--ui-accent);
  stroke: var(--ui-surface);
  stroke-width: 2;
}

.ui-line-chart__halo {
  fill: var(--ui-accent);
  opacity: 0.18;
}

.ui-line-chart__slot {
  fill: transparent;
  cursor: pointer;
}

.ui-line-chart__tooltip {
  position: absolute;
  top: 0;
  display: flex;
  align-items: center;
  gap: var(--ui-space-2);
  padding: 6px 10px;
  border-radius: var(--ui-radius-sm);
  background: var(--ui-surface-raised);
  box-shadow: var(--ui-glass-shadow);
  font-size: var(--ui-font-12);
  font-weight: var(--ui-weight-medium);
  white-space: nowrap;
  pointer-events: none;
}

.ui-line-chart__tooltip--center {
  transform: translateX(-50%);
}

.ui-line-chart__tooltip--end {
  transform: translateX(-100%);
}

.ui-line-chart__tooltip-value {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-1);

  .ui-line-chart__swatch {
    width: 10px;
  }
}
</style>
