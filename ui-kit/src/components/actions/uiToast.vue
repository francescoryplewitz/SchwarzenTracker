<template>
  <!-- The live region stays mounted, so screen readers announce every new toast -->
  <div
    class="ui-toast"
    role="status"
    aria-live="polite"
    data-test="ui-toast-region"
  >
    <transition name="ui-toast">
      <div
        v-if="toast"
        class="ui-toast__panel"
        data-test="ui-toast"
      >
        <span
          v-if="toast.tone"
          class="ui-toast__icon"
          :class="`ui-toast__icon--${toast.tone}`"
          data-test="ui-toast-icon"
        >
          <q-icon :name="toneIcons[toast.tone]" />
        </span>
        <span
          class="ui-toast__message"
          data-test="ui-toast-message"
        >{{ toast.message }}</span>
        <ui-action-button
          v-if="toast.actionLabel"
          tone="secondary"
          pill
          :label="toast.actionLabel"
          data-test="ui-toast-action"
          @click="runAction"
        />
      </div>
    </transition>
  </div>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { toastState, useUiToast } from '../../composables/useUiToast.js'
import { icons } from '../../constants/icons.js'
import UiActionButton from './uiActionButton.vue'

// The icon shows only the result, never the action
const toneIcons = {
  positive: icons.form.check,
  negative: icons.status.exclamation
}

// Renders the toast of useUiToast(); place it once inside UiAppFrame
export default defineComponent({
  name: 'UiToast',

  components: { UiActionButton },

  setup () {
    const { hide } = useUiToast()
    const toast = computed(() => toastState.current)

    const runAction = () => {
      const { onAction } = toastState.current
      hide()
      onAction()
    }

    return { toast, toneIcons, runAction }
  }
})
</script>

<style lang="scss">
// Floating like a sheet, so it keeps its own distance to the bottom safe area
.ui-toast {
  position: fixed;
  right: calc(env(safe-area-inset-right) + var(--ui-space-large));
  bottom: calc(env(safe-area-inset-bottom) + var(--ui-space-small));
  left: calc(env(safe-area-inset-left) + var(--ui-space-large));
  z-index: 2100;
  max-width: 440px;
  margin: 0 auto;
  pointer-events: none;
}

// Above the nav pill (64px) when the frame has a bottom slot
.ui-app-frame--bottom .ui-toast {
  bottom: calc(env(safe-area-inset-bottom) + var(--ui-space-small) + 64px + var(--ui-space-small));
}

// Above a floating element of the page (e.g. the timer capsule, 64px), which sits where the toast would
.ui-app-frame:has(.ui-app-page__floating) .ui-toast {
  bottom: calc(var(--ui-app-frame-bottom-inset) + 64px + var(--ui-space-small));
}

// Solid raised surface like the action menu
.ui-toast__panel {
  display: flex;
  align-items: center;
  gap: var(--ui-space-small);
  min-height: 60px;
  padding: var(--ui-space-small) var(--ui-space-small) var(--ui-space-large);
  border-radius: var(--ui-radius-round);
  background: color-mix(in srgb, var(--ui-white) 9%, var(--ui-bg));
  box-shadow:
    inset 0 0 0 0.5px color-mix(in srgb, var(--ui-text) 14%, transparent),
    var(--ui-glass-shadow);
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
  pointer-events: auto;
}

.body--light .ui-toast__panel {
  background: var(--ui-white);
  box-shadow:
    inset 0 0 0 0.5px color-mix(in srgb, var(--ui-text) 10%, transparent),
    var(--ui-glass-shadow);
}

.ui-toast__panel:has(.ui-toast__icon) {
  padding-left: var(--ui-space-small);
}

.ui-toast__icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--ui-toast-tone) 18%, transparent);
  color: var(--ui-toast-tone);
  font-size: 20px;
}

.ui-toast__icon--positive { --ui-toast-tone: var(--ui-positive); }
.ui-toast__icon--negative { --ui-toast-tone: var(--ui-negative); }

.ui-toast__message {
  flex: 1;
  min-width: 0;
  font-weight: var(--ui-weight-medium);
}

.ui-toast__panel .ui-action-button {
  flex: none;
}

.ui-toast-enter-active,
.ui-toast-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.ui-toast-enter-from,
.ui-toast-leave-to {
  opacity: 0;
  transform: translateY(12px);
}
</style>
