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
    <ul
      v-if="showLegend && legend.length > 0"
      class="ui-muscle-map__legend"
      :data-test="`${testId}-legend`"
    >
      <li
        v-for="key in legend"
        :key="key"
        class="ui-muscle-map__legend-item"
        :data-test="`${testId}-legend-${key}`"
      >
        {{ labels[key] }}
      </li>
    </ul>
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

    const legend = computed(() => Object.keys(props.values)
      .filter(key => valueOf(key) > 0)
      .sort((first, second) => valueOf(second) - valueOf(first)))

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

    return { silhouettePaths, views, intensity, legend, muscleClasses, muscleAttributes, select }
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
</style>
