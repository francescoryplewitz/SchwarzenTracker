<template>
  <div class="playground-app">
    <header class="playground-app__header ui-glass">
      <div class="playground-app__bar">
        <span class="ui-eyebrow">UI Kit</span>
        <q-space />
        <div
          v-for="toggle in toggles"
          :key="toggle.key"
          class="playground-app__toggle"
        >
          <button
            v-for="option in toggle.options"
            :key="option.value"
            type="button"
            class="playground-app__toggle-option"
            :class="{ 'playground-app__toggle-option--active': toggle.model.value === option.value }"
            :data-test="`playground-${toggle.key}-${option.value}`"
            @click="toggle.model.value = option.value"
          >
            {{ option.label }}
          </button>
        </div>
      </div>
      <nav class="playground-app__nav">
        <a
          v-for="section in sections"
          :key="section.id"
          class="playground-app__nav-link"
          :href="`#${section.id}`"
        >{{ section.title }}</a>
      </nav>
    </header>

    <main class="playground-app__main">
      <section
        v-for="section in sections"
        :id="section.id"
        :key="section.id"
        class="playground-app__section"
      >
        <h2 class="playground-app__section-title">
          {{ section.title }}
        </h2>
        <component :is="section.component" />
      </section>
    </main>
  </div>
</template>

<script>
import { computed, defineComponent, inject } from 'vue'
import { Dark } from 'quasar'
import { uiLocaleKey } from '../src/plugin.js'

// Each playground/sections/<file>.vue is picked up automatically, ordered by file name.
// Convention: the section component sets a multi-word `name` and a `title` option for nav and heading.
const sectionModules = import.meta.glob('./sections/*.vue', { eager: true })

const sections = Object.keys(sectionModules)
  .sort()
  .map(path => ({
    id: path.slice('./sections/'.length, -'.vue'.length),
    title: sectionModules[path].default.title,
    component: sectionModules[path].default
  }))

export default defineComponent({
  name: 'PlaygroundApp',
  setup () {
    const locale = inject(uiLocaleKey)

    const mode = computed({
      get: () => (Dark.isActive ? 'dark' : 'light'),
      set: value => Dark.set(value === 'dark')
    })

    const toggles = [
      {
        key: 'mode',
        model: mode,
        options: [
          { label: 'Dunkel', value: 'dark' },
          { label: 'Hell', value: 'light' }
        ]
      },
      {
        key: 'locale',
        model: locale,
        options: [
          { label: 'DE', value: 'de-DE' },
          { label: 'EN', value: 'en-US' }
        ]
      }
    ]

    return { sections, toggles }
  }
})
</script>

<style lang="scss">
.playground-app__header {
  position: sticky;
  top: 0;
  z-index: 10;
  padding: var(--ui-space-small) var(--ui-space-large) 0;
}

.playground-app__bar {
  display: flex;
  align-items: center;
  gap: var(--ui-space-small);
  max-width: 430px;
  margin: 0 auto;
}

.playground-app__toggle {
  display: flex;
  padding: 0;
  border: 1px solid var(--ui-line-strong);
  border-radius: var(--ui-radius);
}

.playground-app__toggle-option {
  min-height: 32px;
  padding: 0 var(--ui-space-small);
  border: 0;
  border-radius: var(--ui-radius);
  background: transparent;
  color: var(--ui-text-muted);
  font: var(--ui-weight-medium) var(--ui-font-text) var(--ui-font-family);
  cursor: pointer;
}

.playground-app__toggle-option--active {
  background: var(--ui-accent-soft);
  color: var(--ui-accent-text);
}

.playground-app__nav {
  display: flex;
  gap: var(--ui-space-large);
  max-width: 430px;
  margin: 0 auto;
  padding: var(--ui-space-small) 0;
  overflow-x: auto;
}

.playground-app__nav-link {
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
  text-decoration: none;
  white-space: nowrap;
}

.playground-app__nav-link:hover {
  color: var(--ui-accent-text);
}

.playground-app__main {
  max-width: 430px;
  margin: 0 auto;
  padding: var(--ui-space-small) var(--ui-space-large) var(--ui-space-large);
}

.playground-app__section {
  scroll-margin-top: 96px;
}

.playground-app__section-title {
  margin: var(--ui-space-large) 0 var(--ui-space-small);
  font-size: var(--ui-font-title);
  font-weight: var(--ui-weight-regular);
  line-height: 26px;
}
</style>
