<template>
  <div
    class="ui-muscle-map"
    :class="{ 'ui-muscle-map--interactive': interactive }"
    :data-test="testId"
  >
    <div
      class="ui-muscle-map__figures"
      :role="interactive ? 'group' : 'img'"
      :aria-label="ariaLabel"
      :data-test="`${testId}-figures`"
    >
      <figure
        v-for="view in views"
        :key="view.key"
        class="ui-muscle-map__figure"
      >
        <svg
          viewBox="16 2 88 250"
          class="ui-muscle-map__svg"
          :aria-hidden="interactive ? undefined : 'true'"
          :data-test="`${testId}-${view.key}`"
        >
          <path
            v-for="path in silhouettePaths"
            :key="path"
            class="ui-muscle-map__silhouette"
            :d="path"
          />
          <ellipse
            class="ui-muscle-map__silhouette"
            cx="60"
            cy="19"
            rx="10.5"
            ry="13.2"
          />
          <g
            v-for="muscle in view.muscles"
            :key="muscle.key"
            v-bind="muscleAttributes(view.key, muscle.key)"
            class="ui-muscle-map__muscle"
            :class="muscleClasses(muscle.key)"
            :style="{ '--ui-muscle-intensity': intensity(muscle.key) }"
            :data-test="`${testId}-${view.key}-${muscle.key}`"
            @click="select(muscle.key)"
            @keydown.enter.space.prevent="select(muscle.key)"
          >
            <path
              v-for="path in muscle.paths"
              :key="path"
              :d="path"
            />
          </g>
        </svg>
        <figcaption class="ui-eyebrow ui-muscle-map__caption">
          {{ view.label }}
        </figcaption>
      </figure>
    </div>
    <template v-if="showLegend">
      <ul
        v-if="legend === 'dots' && activeKeys.length > 0"
        class="ui-muscle-map__legend"
        :data-test="`${testId}-legend`"
      >
        <li
          v-for="key in activeKeys"
          :key="key"
          class="ui-muscle-map__legend-item"
          :data-test="`${testId}-legend-${key}`"
        >
          {{ labels[key] }}
        </li>
      </ul>
      <div
        v-if="legend === 'bars' && activeKeys.length > 0"
        class="ui-muscle-map__bars"
        :data-test="`${testId}-legend`"
      >
        <div
          v-if="legendTitle"
          class="ui-eyebrow ui-muscle-map__bars-title"
          :data-test="`${testId}-legend-title`"
        >
          {{ legendTitle }}
        </div>
        <ul class="ui-muscle-map__bars-list">
          <li
            v-for="key in activeKeys"
            :key="key"
            class="ui-muscle-map__bar-row"
            :data-test="`${testId}-legend-${key}`"
          >
            <span class="ui-muscle-map__bar-label">{{ labels[key] }}</span>
            <span
              class="ui-muscle-map__bar"
              aria-hidden="true"
            >
              <span
                class="ui-muscle-map__bar-fill"
                :style="{ width: `${intensity(key) * 100}%` }"
                :data-test="`${testId}-legend-${key}-bar`"
              />
            </span>
            <span class="ui-muscle-map__bar-value ui-num">
              {{ valueOf(key) }}<span class="ui-muscle-map__bar-unit">{{ ` ${legendUnitLabel}` }}</span>
            </span>
          </li>
        </ul>
      </div>
      <p
        v-if="untrainedLabel && untrainedKeys.length > 0"
        class="ui-muscle-map__untrained"
        :data-test="`${testId}-untrained`"
      >
        {{ untrainedLabel }}: {{ untrainedKeys.map(key => labels[key]).join(', ') }}
      </p>
    </template>
  </div>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { backMuscles, frontMuscles, silhouettePaths } from './muscleMapShapes.js'

// Shoulders, forearms and calves show in both views; the back copy is no second tab stop
const frontKeys = frontMuscles.map(muscle => muscle.key)

export default defineComponent({
  name: 'UiMuscleMap',

  props: {
    // Muscle key → text, for all 12 keys
    labels: { type: Object, required: true },
    ariaLabel: { type: String, required: true },
    frontLabel: { type: String, required: true },
    backLabel: { type: String, required: true },
    // Muscle key → number; the largest value is full intensity, 0 or missing is dimmed
    values: { type: Object, default: () => ({}) },
    selected: { type: String, default: null },
    interactive: { type: Boolean, default: false },
    showLegend: { type: Boolean, default: false },
    // dots: names of the active muscles; bars: name, bar relative to the largest value and the value
    legend: {
      type: String,
      default: 'dots',
      validator: value => ['dots', 'bars'].includes(value)
    },
    // Texts of the bar legend: eyebrow above the bars, unit after each value (screen readers only)
    legendTitle: { type: String, default: undefined },
    legendUnitLabel: { type: String, default: undefined },
    // Prefix of the line listing the muscles without value, e.g. "Nicht trainiert"
    untrainedLabel: { type: String, default: undefined },
    testId: { type: String, default: 'ui-muscle-map' }
  },

  emits: ['select'],

  setup (props, { emit }) {
    const views = computed(() => [
      { key: 'front', label: props.frontLabel, muscles: frontMuscles },
      { key: 'back', label: props.backLabel, muscles: backMuscles }
    ])

    const maxValue = computed(() => Math.max(0, ...Object.values(props.values)))
    const valueOf = key => props.values[key] ?? 0
    const intensity = key => (maxValue.value > 0 ? valueOf(key) / maxValue.value : 0)

    const activeKeys = computed(() => Object.keys(props.values)
      .filter(key => valueOf(key) > 0)
      .sort((first, second) => valueOf(second) - valueOf(first)))

    const untrainedKeys = computed(() => Object.keys(props.labels).filter(key => valueOf(key) === 0))

    const muscleClasses = key => ({
      'ui-muscle-map__muscle--active': valueOf(key) > 0,
      'ui-muscle-map__muscle--selected': props.selected === key
    })

    const muscleAttributes = (view, key) => {
      if (!props.interactive) {
        return {}
      }
      const duplicate = view === 'back' && frontKeys.includes(key)
      return {
        role: 'button',
        tabindex: duplicate ? -1 : 0,
        'aria-hidden': duplicate ? 'true' : undefined,
        'aria-label': props.labels[key],
        'aria-pressed': props.selected === key ? 'true' : 'false'
      }
    }

    const select = (key) => {
      if (props.interactive) {
        emit('select', key)
      }
    }

    return { silhouettePaths, views, valueOf, intensity, activeKeys, untrainedKeys, muscleClasses, muscleAttributes, select }
  }
})
</script>

<style lang="scss">
.ui-muscle-map__figures {
  display: flex;
  justify-content: center;
  gap: var(--ui-space-6);
}

.ui-muscle-map__figure {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  margin: 0;
}

.ui-muscle-map__svg {
  width: 104px;
  height: 296px;
  overflow: visible;
}

.ui-muscle-map__silhouette {
  fill: color-mix(in srgb, var(--ui-slate-500) 16%, transparent);
}

.ui-muscle-map__muscle path {
  fill: color-mix(in srgb, var(--ui-slate-500) 34%, var(--ui-surface));
  transition: fill 0.2s ease;
}

// Continuous mint: the weakest active muscle starts at 28 % so it stays visible
.ui-muscle-map__muscle--active {
  filter: drop-shadow(0 0 calc(var(--ui-muscle-intensity) * 5px) color-mix(in srgb, var(--ui-accent) calc(var(--ui-muscle-intensity) * 70%), transparent));

  path {
    fill: color-mix(in srgb, var(--ui-accent) calc(28% + var(--ui-muscle-intensity) * 72%), var(--ui-surface));
  }
}

.ui-muscle-map__muscle--selected {
  filter: drop-shadow(0 0 5px color-mix(in srgb, var(--ui-accent) 70%, transparent));

  path {
    fill: var(--ui-accent);
  }
}

.ui-muscle-map--interactive .ui-muscle-map__muscle {
  cursor: pointer;
  outline: none;

  &:focus-visible path {
    stroke: var(--ui-accent-text);
    stroke-width: 1;
  }
}

.ui-muscle-map__legend {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px var(--ui-space-3);
  margin: var(--ui-space-3) 0 0;
  padding: 0;
  list-style: none;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-13);
}

.ui-muscle-map__legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;

  &::before {
    content: '';
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--ui-accent);
    box-shadow: 0 0 6px color-mix(in srgb, var(--ui-accent) 70%, transparent);
  }
}

.ui-muscle-map__bars-title {
  margin: var(--ui-space-4) 0 var(--ui-space-2);
  color: var(--ui-text-muted);
}

.ui-muscle-map__bars-list {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.ui-muscle-map__bar-row {
  display: grid;
  grid-template-columns: 96px 1fr 28px;
  align-items: center;
  gap: 10px;
  color: var(--ui-text);
  font-size: var(--ui-font-13);
}

.ui-muscle-map__bar-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-muscle-map__bar {
  height: 6px;
  overflow: hidden;
  border-radius: 3px;
  background: var(--ui-surface-raised);
}

.ui-muscle-map__bar-fill {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: var(--ui-accent);
}

.ui-muscle-map__bar-value {
  text-align: right;
}

// The unit is read out but not shown, the bar title names it
.ui-muscle-map__bar-unit {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.ui-muscle-map__untrained {
  margin: var(--ui-space-2) 0 0;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-12);
}
</style>
