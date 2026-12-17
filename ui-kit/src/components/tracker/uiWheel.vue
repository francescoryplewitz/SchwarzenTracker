<template>
  <div
    class="ui-wheel"
    :class="{ 'ui-wheel--dragging': dragStart !== null }"
    role="spinbutton"
    tabindex="0"
    :aria-label="ariaLabel"
    :aria-valuenow="selectedIndex"
    :aria-valuemin="0"
    :aria-valuemax="values.length - 1"
    :aria-valuetext="valueText"
    :data-test="testId"
    @touchstart.stop="startDrag"
    @touchmove.stop.prevent="moveDrag"
    @touchend.stop="endDrag"
    @touchcancel.stop="endDrag"
    @wheel.prevent="scrollWheel"
    @keydown.up.prevent="select(selectedIndex - 1)"
    @keydown.down.prevent="select(selectedIndex + 1)"
  >
    <div
      class="ui-wheel__band"
      aria-hidden="true"
    />
    <div
      v-for="row in rows"
      :key="row.index"
      class="ui-wheel__row ui-num"
      :class="`ui-wheel__row--d${row.distance}`"
      :style="{ transform: `translateY(${row.top}px)` }"
      aria-hidden="true"
      :data-test="`${testId}-row`"
    >
      {{ row.text }}
    </div>
    <span
      v-if="label !== ''"
      class="ui-wheel__label"
      aria-hidden="true"
      :data-test="`${testId}-label`"
    >{{ label }}</span>
  </div>
</template>

<script>
import { computed, defineComponent, ref } from 'vue'

const ROW_HEIGHT = 36
// Five visible rows: the selected one in the band and two on each side
const SIDE_ROWS = 2

export default defineComponent({
  name: 'UiWheel',

  props: {
    modelValue: { type: [Number, String], required: true },
    values: { type: Array, required: true },
    ariaLabel: { type: String, required: true },
    label: { type: String, default: '' },
    formatter: { type: Function, default: String },
    testId: { type: String, default: 'ui-wheel' }
  },

  emits: ['update:modelValue'],

  setup (props, { emit }) {
    const dragStart = ref(null)
    // Rows the finger has moved the wheel since touchstart, positive towards the end of the list
    const dragRows = ref(0)
    let wheelDelta = 0

    const selectedIndex = computed(() => props.values.indexOf(props.modelValue))
    const lastIndex = computed(() => props.values.length - 1)
    const clampIndex = index => Math.min(lastIndex.value, Math.max(0, index))
    const position = computed(() => clampIndex(selectedIndex.value + dragRows.value))

    const valueText = computed(() => [props.formatter(props.modelValue), props.label].filter(Boolean).join(' '))

    const rows = computed(() => {
      const center = Math.round(position.value)
      const rows = []
      for (let index = Math.max(0, center - SIDE_ROWS - 1); index <= Math.min(lastIndex.value, center + SIDE_ROWS + 1); index++) {
        rows.push({
          index,
          text: props.formatter(props.values[index]),
          distance: Math.min(SIDE_ROWS + 1, Math.abs(index - center)),
          top: (index - position.value + SIDE_ROWS) * ROW_HEIGHT
        })
      }
      return rows
    })

    const select = (index) => {
      const next = clampIndex(index)
      if (next !== selectedIndex.value) {
        emit('update:modelValue', props.values[next])
      }
    }

    const startDrag = (event) => {
      dragStart.value = event.touches[0].clientY
      dragRows.value = 0
    }

    const moveDrag = (event) => {
      dragRows.value = (dragStart.value - event.touches[0].clientY) / ROW_HEIGHT
    }

    // Snaps to the nearest row
    const endDrag = () => {
      const index = Math.round(position.value)
      dragStart.value = null
      dragRows.value = 0
      select(index)
    }

    // Trackpads send many small deltas, a mouse notch one large: one row per row height, at most one per event
    const scrollWheel = (event) => {
      wheelDelta += event.deltaY
      if (Math.abs(wheelDelta) >= ROW_HEIGHT) {
        select(selectedIndex.value + Math.sign(wheelDelta))
        wheelDelta = 0
      }
    }

    return { dragStart, selectedIndex, valueText, rows, select, startDrag, moveDrag, endDrag, scrollWheel }
  }
})
</script>

<style lang="scss">
.ui-wheel {
  position: relative;
  height: calc(5 * 36px);
  overflow: hidden;
  outline: none;
  touch-action: none;
  user-select: none;
  cursor: ns-resize;
}

.ui-wheel:focus-visible .ui-wheel__band {
  box-shadow: inset 0 0 0 2px var(--ui-accent);
}

.ui-wheel__band {
  position: absolute;
  top: calc(2 * 36px);
  right: 0;
  left: 0;
  height: 36px;
  border-radius: var(--ui-radius);
  background: color-mix(in srgb, var(--ui-slate-500) 16%, transparent);
  box-shadow: inset 0 0 0 1px var(--ui-line);
}

.ui-wheel__row {
  position: absolute;
  top: 0;
  right: 0;
  left: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 36px;
  padding: 0 var(--ui-space-small);
  color: var(--ui-text-muted);
  font-family: var(--ui-font-family);
  transition: transform 0.18s ease, opacity 0.18s ease;
}

.ui-wheel--dragging .ui-wheel__row {
  transition: none;
}

.ui-wheel__row--d0 {
  color: var(--ui-accent-text);
  font-size: var(--ui-font-text);
  font-weight: var(--ui-weight-medium);
}

.ui-wheel__row--d1 {
  font-size: var(--ui-font-text);
  opacity: 0.8;
}

.ui-wheel__row--d2 {
  font-size: var(--ui-font-text);
  opacity: 0.4;
}

.ui-wheel__row--d3 {
  font-size: var(--ui-font-text);
  opacity: 0;
}

.ui-wheel__label {
  position: absolute;
  top: calc(2 * 36px);
  right: var(--ui-space-large);
  display: flex;
  align-items: center;
  height: 36px;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
}
</style>
