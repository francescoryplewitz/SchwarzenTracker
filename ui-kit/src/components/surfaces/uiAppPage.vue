<template>
  <main
    ref="root"
    class="ui-app-page"
    :data-test="testId"
  >
    <ui-page-header
      :title="title"
      :subtitle="subtitle"
      :test-id="`${testId}-header`"
    >
      <template
        v-if="$slots.start && !navStart"
        #start
      >
        <div class="ui-app-page__start">
          <slot name="start" />
        </div>
      </template>
      <template
        v-if="$slots.search"
        #search
      >
        <slot name="search" />
      </template>
      <template
        v-if="$slots.actions"
        #end
      >
        <slot name="actions" />
      </template>
      <template
        v-if="$slots.badges"
        #badges
      >
        <slot name="badges" />
      </template>
    </ui-page-header>
    <teleport
      v-if="$slots.start && navStart"
      :to="navStart"
    >
      <div class="ui-app-page__start">
        <slot name="start" />
      </div>
    </teleport>
    <!-- Inside UiAppFrame: once the large title scrolls away, a glass bar keeps the small title and the controls -->
    <div
      v-if="frame"
      class="ui-app-page__bar"
      :class="{ 'ui-app-page__bar--on': collapsed }"
      :data-test="`${testId}-bar`"
    >
      <template v-if="collapsed">
        <div class="ui-app-page__bar-start">
          <slot
            v-if="!navStart"
            name="start"
          />
        </div>
        <span
          class="ui-app-page__bar-title"
          :data-test="`${testId}-bar-title`"
        >{{ title }}</span>
        <div class="ui-app-page__bar-end">
          <slot name="actions" />
        </div>
      </template>
    </div>
    <slot />
    <div
      v-if="$slots.floating"
      class="ui-app-page__floating"
      :data-test="`${testId}-floating`"
    >
      <slot name="floating" />
    </div>
  </main>
</template>

<script>
import { computed, defineComponent, inject, onBeforeUnmount, onMounted, ref } from 'vue'
import UiPageHeader from './uiPageHeader.vue'

export default defineComponent({
  name: 'UiAppPage',

  components: { UiPageHeader },

  props: {
    title: { type: String, required: true },
    subtitle: { type: String, default: undefined },
    testId: { type: String, default: 'ui-app-page' }
  },

  // The floating slot sticks above the bottom edge (frame inset: safe area and nav pill) and keeps
  // its own height in the flow, so it never covers the last entry.
  // Title row: start (back), title, search and actions in one line. Inside UiAppFrame the start slot goes into
  // the nav capsule while the frame shows one; the frame's edge swipe presses it
  setup (props, { slots }) {
    const frame = inject('uiAppFrame', null)
    const root = ref(null)
    const collapsed = ref(false)
    const navStart = computed(() => frame?.navStart)

    // The bar shows once the page scrolled by the height of the large title, so it is under the bar
    const updateCollapsed = () => {
      collapsed.value = window.scrollY > root.value.querySelector('.ui-page-header__title').offsetHeight
    }

    if (frame) {
      if (slots.start) {
        frame.pageStart++
        onBeforeUnmount(() => { frame.pageStart-- })
      }
      onMounted(() => window.addEventListener('scroll', updateCollapsed, { passive: true }))
      onBeforeUnmount(() => window.removeEventListener('scroll', updateCollapsed))
    }

    return { frame, root, collapsed, navStart }
  }
})
</script>

<style lang="scss">
.ui-app-page {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-small);
  box-sizing: border-box;
  width: 100%;
  padding:
    0
    calc(env(safe-area-inset-right) + var(--ui-space-large))
    var(--ui-space-large)
    calc(env(safe-area-inset-left) + var(--ui-space-large));
}

// The start control keeps its own layout inside the header row or the nav capsule
.ui-app-page__start {
  display: contents;
}

.ui-app-page__bar {
  position: fixed;
  top: 0;
  right: 0;
  left: 0;
  z-index: 2000;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  column-gap: var(--ui-space-small);
  align-items: center;
  box-sizing: border-box;
  min-height: calc(env(safe-area-inset-top) + var(--ui-space-small) + var(--ui-touch-min) + var(--ui-space-small));
  padding:
    calc(env(safe-area-inset-top) + var(--ui-space-small))
    calc(env(safe-area-inset-right) + var(--ui-space-large))
    var(--ui-space-small)
    calc(env(safe-area-inset-left) + var(--ui-space-large));
  border-bottom: 0.5px solid var(--ui-line);
  background: color-mix(in srgb, var(--ui-bg) 72%, transparent);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s ease;
}

.ui-app-page__bar--on {
  opacity: 1;
  pointer-events: auto;
}

.ui-app-page__bar-start,
.ui-app-page__bar-end {
  display: flex;
  align-items: center;
  gap: var(--ui-space-small);
}

.ui-app-page__bar-end {
  justify-content: flex-end;
}

.ui-app-page__bar-title {
  overflow: hidden;
  max-width: 60vw;
  font-size: var(--ui-font-text);
  font-weight: var(--ui-weight-medium);
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (prefers-reduced-motion: reduce) {
  .ui-app-page__bar {
    transition: none;
  }
}

// A short page with a floating element still fills the frame, so the element sits at the bottom edge instead of
// right under the content
.ui-app-frame__page:has(.ui-app-page__floating) {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  min-height: 100dvh;
}

.ui-app-page:has(> .ui-app-page__floating) {
  flex: 1;
}

// Only the slotted content takes touches, the rest of the row lets them through
.ui-app-page__floating {
  position: sticky;
  bottom: var(--ui-app-frame-bottom-inset, var(--ui-space-small));
  margin-top: auto;
  z-index: 10;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--ui-space-small);
  pointer-events: none;

  > * {
    pointer-events: auto;
  }
}
</style>
