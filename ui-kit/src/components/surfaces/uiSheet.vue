<template>
  <q-dialog
    :model-value="modelValue"
    position="bottom"
    class="ui-sheet-dialog"
    @update:model-value="requestClose"
    @before-show="offset = 0"
  >
    <!-- Quasar enables pointer events only for a div as direct child of the dialog -->
    <div
      class="ui-sheet ui-glass--liquid"
      :class="{ 'ui-sheet--dragging': dragging === true }"
      :style="dragStyle"
      :data-test="testId"
      @touchstart="startDrag"
      @touchmove="moveDrag"
      @touchend="endDrag"
      @touchcancel="cancelDrag"
    >
      <div
        class="ui-sheet__handle"
        aria-hidden="true"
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
        <!-- Actions like "Fertig" replace the close button (UI-04) -->
        <div
          v-if="$slots['header-actions']"
          class="ui-sheet__header-actions"
          :data-test="`${testId}-header-actions`"
        >
          <slot name="header-actions" />
        </div>
        <ui-icon-button
          v-else
          class="ui-sheet__close"
          :label="closeLabel"
          :icon="icons.action.close"
          :data-test="`${testId}-close`"
          @click="requestClose"
        />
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
import { icons } from '../../constants/icons.js'
import { useSwipeToClose } from '../../composables/useSwipeToClose.js'
import UiIconButton from '../actions/uiIconButton.vue'

export default defineComponent({
  name: 'UiSheet',

  components: { UiIconButton },

  props: {
    modelValue: { type: Boolean, default: false },
    title: { type: String, required: true },
    subtitle: { type: String, default: undefined },
    closeLabel: { type: String, required: true },
    // Resolves false to keep the sheet open, e.g. useDirtyGuard().commitBeforeLeave
    beforeClose: { type: Function, default: () => true },
    testId: { type: String, default: 'ui-sheet' }
  },

  emits: ['update:modelValue'],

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

    return { icons, requestClose, ...swipe }
  }
})
</script>

<style lang="scss">
// The dialog root and inner wrapper are rendered by Quasar, so the sheet is styled unscoped
.ui-sheet-dialog .q-dialog__backdrop {
  background: var(--ui-scrim);
}

.ui-sheet-dialog .q-dialog__inner.q-dialog__inner--bottom {
  padding: env(safe-area-inset-top) env(safe-area-inset-right) 0 env(safe-area-inset-left);
}

.ui-sheet-dialog .q-dialog__inner > .ui-sheet {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 100%;
  max-width: 560px;
  // dvh is the space left above an open keyboard; the status bar stays free
  max-height: min(90dvh, calc(100dvh - env(safe-area-inset-top) - var(--ui-space-6)));
  padding: var(--ui-space-2) var(--ui-space-4) calc(var(--ui-space-4) + env(safe-area-inset-bottom));
  overflow: hidden;
  border-radius: var(--ui-radius-sheet) var(--ui-radius-sheet) 0 0;
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  // Springs back after a short swipe
  transition: transform 0.2s ease;
}

// Follows the finger without delay while swiped
.ui-sheet-dialog .q-dialog__inner > .ui-sheet--dragging {
  transition: none;
}

.ui-sheet__handle {
  flex: none;
  width: 40px;
  height: 5px;
  margin: 0 auto var(--ui-space-2);
  border-radius: var(--ui-radius-pill);
  background: var(--ui-line-strong);
}

.ui-sheet__header {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--ui-space-3);
  padding: 0 0 var(--ui-space-3) var(--ui-space-1);
}

.ui-sheet__heading {
  flex: 1;
  min-width: 0;
}

.ui-sheet__title {
  margin: 0;
  font-size: var(--ui-font-20);
  font-weight: var(--ui-weight-regular);
  line-height: 1.25;
  letter-spacing: normal;
}

.ui-sheet__subtitle {
  margin: 2px 0 0;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-13);
}

.ui-sheet__header-actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--ui-space-2);
}

.q-btn.ui-sheet__close {
  background: color-mix(in srgb, var(--ui-text-muted) 14%, transparent);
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
  gap: var(--ui-space-3);
  padding-top: var(--ui-space-3);
}
</style>
