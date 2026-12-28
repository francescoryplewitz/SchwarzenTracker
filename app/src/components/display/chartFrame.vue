<template>
  <div class="chart-frame">
    <div class="chart-frame__readout">
      <div
        v-for="value in values"
        :key="value.key"
      >
        <div
          v-if="value.label"
          class="chart-frame__legend"
          data-test="chart-legend"
        >
          <i
            class="chart-frame__swatch"
            :class="{ 'chart-frame__swatch--muted': value.muted }"
          />{{ value.label }}
        </div>
        <span
          class="chart-frame__value ui-num"
          data-test="chart-value"
        >{{ value.text }}<small>{{ value.unit }}</small></span>
      </div>
      <div
        class="chart-frame__when ui-num"
        data-test="chart-when"
      >
        <div
          v-for="line in points[selectedIndex].when"
          :key="line"
        >
          {{ line }}
        </div>
      </div>
    </div>
    <svg
      :viewBox="`0 0 ${CHART.width} ${CHART.height}`"
      class="chart-frame__svg"
      role="slider"
      tabindex="0"
      :aria-label="ariaLabel"
      aria-valuemin="1"
      :aria-valuemax="points.length"
      :aria-valuenow="selectedIndex + 1"
      :aria-valuetext="valueText"
      data-test="chart"
      @keydown.left.prevent="step(-1)"
      @keydown.right.prevent="step(1)"
    >
      <g
        v-for="tick in ticks"
        :key="tick.text"
      >
        <line
          :x1="left"
          :x2="CHART.width"
          :y1="tick.y"
          :y2="tick.y"
          class="chart-frame__grid"
        />
        <text
          :x="left - 8"
          :y="tick.y + 5"
          text-anchor="end"
          class="chart-frame__axis ui-num"
          data-test="chart-tick"
        >{{ tick.text }}</text>
      </g>
      <line
        :x1="points[selectedIndex].x"
        :x2="points[selectedIndex].x"
        :y1="CHART.top"
        :y2="CHART.bottom"
        class="chart-frame__guide"
      />
      <slot />
      <text
        v-for="label in labels"
        :key="label.index"
        :x="label.x"
        :y="CHART.height - 4"
        text-anchor="middle"
        class="chart-frame__axis ui-num"
        :class="{ 'chart-frame__axis--selected': label.index === selectedIndex }"
        data-test="chart-x-label"
      >{{ label.text }}</text>
      <!-- On top and never re-rendered, so the finger keeps its target while the marks below change -->
      <rect
        :width="CHART.width"
        :height="CHART.height"
        class="chart-frame__touch"
        data-test="chart-touch"
        @pointerdown="scrub"
        @pointermove="scrub"
      />
    </svg>
  </div>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { Haptics, ImpactStyle } from '@capacitor/haptics'
import { CHART, labelIndexes, nearestIndex } from './chartMath.js'

// Half of the widest x label, so labels at the edges stay inside
const LABEL_EDGE = 20

// Frame of a chart: value and date of the selected point above, y axis with grid, x labels and the selection. A finger on
// the chart selects the nearest point and moves the selection while it glides sideways; up and down scrolls the page.
// The marks (bars, lines) come in the slot
export default defineComponent({
  name: 'ChartFrame',

  props: {
    // [{ x, label, when }] when is a list of lines, e.g. ['KW 45', '02.11. – 08.11.']
    points: { type: Array, required: true },
    // [{ y, text }]
    ticks: { type: Array, required: true },
    // Left edge of the plot
    left: { type: Number, required: true },
    selectedIndex: { type: Number, required: true },
    // Values of the selected point [{ key, text, unit, label?, muted? }], label shows a legend entry
    values: { type: Array, required: true },
    ariaLabel: { type: String, required: true }
  },

  emits: ['update:selectedIndex'],

  setup (props, { emit }) {
    const xs = computed(() => props.points.map(point => point.x))
    const labels = computed(() => labelIndexes(xs.value, props.selectedIndex).map(index => ({
      index, text: props.points[index].label, x: Math.min(CHART.width - LABEL_EDGE, Math.max(LABEL_EDGE, xs.value[index]))
    })))

    const valueText = computed(() => [
      props.points[props.selectedIndex].when.join(' '),
      ...props.values.map(({ label, text, unit }) => [label, text, unit].filter(Boolean).join(' '))
    ].join(', '))

    const select = (index) => {
      if (index !== props.selectedIndex) {
        emit('update:selectedIndex', index)
      }
    }

    // Browsers send the moves of a touch to the element where it began; a mouse counts only with a pressed button
    const scrub = (event) => {
      if (event.buttons === 0) {
        return
      }
      const { left, width } = event.currentTarget.getBoundingClientRect()
      const index = nearestIndex(xs.value, (event.clientX - left) / width * CHART.width)
      if (index !== props.selectedIndex) {
        Haptics.impact({ style: ImpactStyle.Light })
      }
      select(index)
    }

    const step = offset => select(Math.min(props.points.length - 1, Math.max(0, props.selectedIndex + offset)))

    return { CHART, labels, valueText, scrub, step }
  }
})
</script>

<style lang="scss">
.chart-frame {
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
}

.chart-frame__readout {
  display: flex;
  align-items: flex-end;
  gap: var(--ui-space-large);
  margin-bottom: var(--ui-space-small);
}

.chart-frame__legend {
  display: flex;
  align-items: center;
  gap: var(--ui-space-small);
  color: var(--ui-text-muted);
}

.chart-frame__swatch {
  width: 16px;
  border-top: 2px solid var(--ui-accent);
}

.chart-frame__swatch--muted {
  border-top: 2px dashed var(--ui-text-muted);
}

.chart-frame__value {
  font-size: var(--ui-font-title);
  line-height: 1.3;
  white-space: nowrap;

  small {
    margin-left: calc(var(--ui-space-small) / 2);
    color: var(--ui-text-muted);
    font-size: var(--ui-font-text);
    font-weight: var(--ui-weight-regular);
  }
}

.chart-frame__when {
  margin-left: auto;
  color: var(--ui-text-muted);
  font-weight: var(--ui-weight-regular);
  text-align: right;
  white-space: nowrap;
}

.chart-frame__svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;

  &:focus-visible {
    outline: 2px solid var(--ui-accent);
    outline-offset: 2px;
  }
}

.chart-frame__grid {
  stroke: var(--ui-line);
}

.chart-frame__guide {
  stroke: var(--ui-text-muted);
  stroke-dasharray: 2 3;
  opacity: 0.6;
}

.chart-frame__axis {
  fill: var(--ui-text-muted);
  font-size: var(--ui-font-text);
  font-weight: var(--ui-weight-regular);
}

.chart-frame__axis--selected {
  fill: var(--ui-accent-text);
  font-weight: var(--ui-weight-medium);
}

.chart-frame__touch {
  fill: transparent;
  cursor: ew-resize;
  touch-action: pan-y;
}
</style>
