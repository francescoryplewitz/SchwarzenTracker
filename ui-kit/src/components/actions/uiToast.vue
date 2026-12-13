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
        class="ui-toast__panel ui-glass--liquid"
        data-test="ui-toast"
      >
        <q-icon
          v-if="toast.icon"
          class="ui-toast__icon"
          :name="toast.icon"
          data-test="ui-toast-icon"
        />
        <span
          class="ui-toast__message"
          data-test="ui-toast-message"
        >{{ toast.message }}</span>
        <ui-action-button
          v-if="toast.actionLabel"
          tone="link"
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
import UiActionButton from './uiActionButton.vue'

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

    return { toast, runAction }
  }
})
</script>

<style lang="scss">
// Floating like a sheet, so it keeps its own distance to the bottom safe area
.ui-toast {
  position: fixed;
  right: calc(env(safe-area-inset-right) + var(--ui-space-4));
  bottom: calc(env(safe-area-inset-bottom) + var(--ui-space-3));
  left: calc(env(safe-area-inset-left) + var(--ui-space-4));
  z-index: 2100;
  max-width: 440px;
  margin: 0 auto;
  pointer-events: none;
}

// Above the nav pill (64px) when the frame has a bottom slot
.ui-app-frame--bottom .ui-toast {
  bottom: calc(env(safe-area-inset-bottom) + var(--ui-space-3) + 64px + var(--ui-space-3));
}

.ui-toast__panel {
  display: flex;
  align-items: center;
  gap: var(--ui-space-3);
  min-height: var(--ui-row-height);
  padding: 0 var(--ui-space-2) 0 var(--ui-space-4);
  border-radius: var(--ui-radius-card);
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-14);
  pointer-events: auto;
}

.ui-toast__icon {
  flex: none;
  color: var(--ui-positive);
  font-size: 20px;
}

.ui-toast__message {
  flex: 1;
  min-width: 0;
  padding: var(--ui-space-2) 0;
}

.ui-toast__panel .q-btn.ui-action-button {
  flex: none;
  padding: 0 var(--ui-space-3);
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
