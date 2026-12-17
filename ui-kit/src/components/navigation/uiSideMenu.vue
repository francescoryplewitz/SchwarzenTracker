<template>
  <q-dialog
    :model-value="modelValue"
    position="left"
    class="ui-side-menu-dialog"
    @update:model-value="$emit('update:modelValue', $event)"
    @before-show="offset = 0"
  >
    <!-- Quasar enables pointer events only for a div as direct child of the dialog -->
    <div
      class="ui-side-menu ui-glass"
      :class="{ 'ui-side-menu--dragging': dragging === true }"
      :style="dragStyle"
      :data-test="testId"
      @touchstart="startDrag"
      @touchmove="moveDrag"
      @touchend="endDrag"
      @touchcancel="cancelDrag"
    >
      <h2
        class="ui-side-menu__title"
        :data-test="`${testId}-title`"
      >
        {{ title }}
      </h2>
      <div class="ui-side-menu__body">
        <slot name="header" />
        <nav
          class="ui-side-menu__items"
          :aria-label="title"
        >
          <component
            :is="item.to ? 'router-link' : 'button'"
            v-for="item in items"
            :key="item.value"
            :to="item.to"
            :type="item.to ? undefined : 'button'"
            class="ui-side-menu__item"
            :data-test="`${testId}-${item.value}`"
            @click="select(item.value)"
          >
            <q-icon
              class="ui-side-menu__icon"
              :name="item.icon"
            />
            <span
              class="ui-side-menu__label"
              :data-test="`${testId}-${item.value}-label`"
            >{{ item.label }}</span>
            <span
              v-if="item.count"
              class="ui-side-menu__count ui-num"
              :data-test="`${testId}-${item.value}-count`"
            >
              {{ item.count }}
            </span>
          </component>
        </nav>
      </div>
      <footer
        v-if="$slots.footer"
        class="ui-side-menu__footer"
        :data-test="`${testId}-footer`"
      >
        <slot name="footer" />
      </footer>
    </div>
  </q-dialog>
</template>

<script>
import { defineComponent } from 'vue'
import { useSwipeToClose } from '../../composables/useSwipeToClose.js'

// Closes by a swipe to the left, a tap beside the panel or the system back gesture; no close button
export default defineComponent({
  name: 'UiSideMenu',

  props: {
    modelValue: { type: Boolean, default: false },
    title: { type: String, required: true },
    items: { type: Array, required: true },
    testId: { type: String, default: 'ui-side-menu' }
  },

  emits: ['update:modelValue', 'select'],

  setup (props, { emit }) {
    const select = (value) => {
      emit('select', value)
      emit('update:modelValue', false)
    }

    // The parent may keep the panel open, then it springs back
    const swipe = useSwipeToClose({
      direction: 'left',
      close: () => emit('update:modelValue', false),
      isOpen: () => props.modelValue
    })

    return { select, ...swipe }
  }
})
</script>

<style lang="scss">
// The dialog root and inner wrapper are rendered by Quasar, so the panel is styled unscoped
.ui-side-menu-dialog .q-dialog__backdrop {
  background: var(--ui-scrim);
}

.ui-side-menu-dialog .q-dialog__inner.q-dialog__inner--left {
  align-items: stretch;
  padding:
    calc(env(safe-area-inset-top) + var(--ui-space-small))
    0
    calc(env(safe-area-inset-bottom) + var(--ui-space-small))
    calc(env(safe-area-inset-left) + var(--ui-space-small));
}

.ui-side-menu-dialog .q-dialog__inner > .ui-side-menu {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: min(300px, calc(100vw - 56px));
  height: 100%;
  max-height: none;
  padding: var(--ui-space-large) var(--ui-space-small);
  overflow: hidden;
  border-radius: var(--ui-radius-large);
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  // Springs back after a short swipe
  transition: transform 0.2s ease;
}

// Follows the finger without delay while swiped
.ui-side-menu-dialog .q-dialog__inner > .ui-side-menu--dragging {
  transition: none;
}

.ui-side-menu__title {
  flex: none;
  margin: 0;
  padding: var(--ui-space-small) var(--ui-space-large) var(--ui-space-large);
  overflow: hidden;
  font-size: var(--ui-font-text);
  font-weight: var(--ui-weight-medium);
  line-height: 1.25;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-side-menu__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--ui-space-large);
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}

// Entries sit directly on the glass; the current page is a lens capsule
.ui-side-menu__items {
  display: flex;
  flex-direction: column;
}

.ui-side-menu__item {
  display: flex;
  align-items: center;
  gap: var(--ui-space-large);
  min-height: 50px;
  padding: 0 var(--ui-space-large);
  border: 0;
  border-radius: var(--ui-radius-round);
  background: transparent;
  color: var(--ui-text);
  font: inherit;
  font-size: var(--ui-font-text);
  text-align: left;
  text-decoration: none;
  cursor: pointer;

  &.router-link-active {
    background: var(--ui-lens);

    .ui-side-menu__icon {
      color: var(--ui-accent-text);
    }
  }

  &:focus-visible {
    outline: 2px solid var(--ui-accent);
    outline-offset: -2px;
  }
}

.ui-side-menu__icon {
  flex: none;
  color: var(--ui-text-muted);
  font-size: 22px;
}

.ui-side-menu__label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ui-side-menu__count {
  display: grid;
  flex: none;
  place-items: center;
  min-width: 22px;
  height: 22px;
  box-sizing: border-box;
  padding: 0 var(--ui-space-small);
  border-radius: var(--ui-radius-round);
  background: var(--ui-primary-bg);
  color: var(--ui-primary-on);
  font-size: var(--ui-font-label);
  font-weight: var(--ui-weight-medium);
}

.ui-side-menu__footer {
  flex: none;
  padding-top: var(--ui-space-small);
  text-align: center;
}
</style>
