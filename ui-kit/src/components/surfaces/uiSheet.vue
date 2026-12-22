<template>
  <q-dialog
    :model-value="modelValue"
    position="bottom"
    class="ui-sheet-dialog"
    @update:model-value="requestClose"
    @before-show="offset = 0"
    @hide="$emit('hide')"
  >
    <!-- Quasar enables pointer events only for a div as direct child of the dialog -->
    <div
      class="ui-sheet"
      :class="{ 'ui-sheet--dragging': dragging === true }"
      :style="dragStyle"
      :data-test="testId"
      @touchstart="startDrag"
      @touchmove="moveDrag"
      @touchend="endDrag"
      @touchcancel="cancelDrag"
    >
      <!-- The grip closes like the swipe; it is the close button for taps, keyboards and screen readers -->
      <button
        type="button"
        class="ui-sheet__handle"
        :aria-label="closeLabel"
        :data-test="`${testId}-close`"
        @click="requestClose"
      />
      <header class="ui-sheet__header">
        <div class="ui-sheet__heading">
          <h2
            class="ui-sheet__title"
            :data-test="`${testId}-title`"
          >
            {{ title }}
          </h2>
          <p
            v-if="subtitle"
            class="ui-sheet__subtitle"
            :data-test="`${testId}-subtitle`"
          >
            {{ subtitle }}
          </p>
        </div>
        <!-- Actions like "Fertig" sit top right (UI-04) -->
        <div
          v-if="$slots['header-actions']"
          class="ui-sheet__header-actions"
          :data-test="`${testId}-header-actions`"
        >
          <slot name="header-actions" />
        </div>
      </header>
      <div
        ref="body"
        class="ui-sheet__body"
        :data-test="`${testId}-body`"
      >
        <slot />
      </div>
      <footer
        v-if="$slots.footer"
        class="ui-sheet__footer"
        :data-test="`${testId}-footer`"
      >
        <slot name="footer" />
      </footer>
    </div>
  </q-dialog>
</template>

<script>
import { defineComponent, useTemplateRef } from 'vue'
import { useSwipeToClose } from '../../composables/useSwipeToClose.js'

export default defineComponent({
  name: 'UiSheet',

  props: {
    modelValue: { type: Boolean, default: false },
    title: { type: String, required: true },
    subtitle: { type: String, default: undefined },
    closeLabel: { type: String, required: true },
    // Resolves false to keep the sheet open, e.g. useDirtyGuard().commitBeforeLeave
    beforeClose: { type: Function, default: () => true },
    testId: { type: String, default: 'ui-sheet' }
  },

  // hide: closed after its transition, the page behind it scrolls again
  emits: ['update:modelValue', 'hide'],

  setup (props, { emit }) {
    const body = useTemplateRef('body')

    const requestClose = async () => {
      if (await props.beforeClose()) {
        emit('update:modelValue', false)
      }
    }

    // A scrolled body scrolls back first instead of closing the sheet
    const swipe = useSwipeToClose({
      direction: 'down',
      close: requestClose,
      isOpen: () => props.modelValue,
      canStart: () => body.value.scrollTop === 0
    })

    return { requestClose, ...swipe }
  }
})
</script>

<style lang="scss">
// The dialog root and inner wrapper are rendered by Quasar, so the sheet is styled unscoped
.ui-sheet-dialog .q-dialog__backdrop {
  background: var(--ui-scrim);
  -webkit-backdrop-filter: blur(6px);
  backdrop-filter: blur(6px);
}

// Floats a small space above the bottom like the confirm dialog
.ui-sheet-dialog .q-dialog__inner.q-dialog__inner--bottom {
  padding:
    env(safe-area-inset-top) calc(env(safe-area-inset-right) + var(--ui-space-small))
    max(var(--ui-space-small), env(safe-area-inset-bottom)) calc(env(safe-area-inset-left) + var(--ui-space-small));
}

.ui-sheet-dialog .q-dialog__inner > .ui-sheet {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 100%;
  max-width: 560px;
  // dvh is the space left above an open keyboard; the status bar stays free
  max-height: min(90dvh, calc(100dvh - env(safe-area-inset-top) - var(--ui-space-large)));
  padding: var(--ui-space-small) var(--ui-space-large) var(--ui-space-large);
  overflow: hidden;
  border-radius: var(--ui-radius-large);
  // Darkest navy like the page, set apart by its edge and the blurred scrim; no glass
  background: var(--ui-bg);
  box-shadow:
    inset 0 0 0 0.5px color-mix(in srgb, var(--ui-text) 14%, transparent),
    var(--ui-glass-shadow);
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  // Springs back after a short swipe
  transition: transform 0.2s ease;
}

.body--light .ui-sheet-dialog .q-dialog__inner > .ui-sheet {
  background: var(--ui-white);
  box-shadow:
    inset 0 0 0 0.5px color-mix(in srgb, var(--ui-text) 8%, transparent),
    var(--ui-glass-shadow);
}

// Follows the finger without delay while swiped
.ui-sheet-dialog .q-dialog__inner > .ui-sheet--dragging {
  transition: none;
}

// 36 × 5 grip inside a larger touch area
.ui-sheet__handle {
  display: grid;
  flex: none;
  place-items: center;
  width: 64px;
  height: 21px;
  margin: -8px auto 4px;
  padding: 0;
  border: 0;
  border-radius: var(--ui-radius-round);
  background: transparent;
  cursor: pointer;

  &::before {
    content: '';
    width: 36px;
    height: 5px;
    border-radius: var(--ui-radius-round);
    background: color-mix(in srgb, var(--ui-text) 22%, transparent);
  }
}

.ui-sheet__header {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--ui-space-small);
  min-height: 44px;
  padding-bottom: var(--ui-space-large);
}

.ui-sheet__heading {
  flex: 1;
  min-width: 0;
}

.ui-sheet__title {
  margin: 0;
  font-size: var(--ui-font-text);
  font-weight: var(--ui-weight-medium);
  line-height: 1.25;
}

.ui-sheet__subtitle {
  margin: 0 0 0;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
}

.ui-sheet__header-actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--ui-space-small);
}

.ui-sheet__body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.ui-sheet__footer {
  display: flex;
  flex: none;
  gap: var(--ui-space-small);
  padding-top: var(--ui-space-small);
}
</style>
