<template>
  <q-dialog
    :model-value="modelValue"
    position="bottom"
    class="ui-confirm-dialog-root"
    @update:model-value="cancel"
    @before-show="offset = 0"
  >
    <!-- Quasar enables pointer events only for a div as direct child of the dialog -->
    <div
      class="ui-confirm-dialog"
      :class="{ 'ui-confirm-dialog--dragging': dragging === true }"
      :style="dragStyle"
      role="alertdialog"
      :aria-label="title"
      :data-test="testId"
      @touchstart="startDrag"
      @touchmove="moveDrag"
      @touchend="endDrag"
      @touchcancel="cancelDrag"
    >
      <div
        class="ui-confirm-dialog__grip"
        aria-hidden="true"
      />
      <div
        class="ui-confirm-dialog__icon"
        :class="`ui-confirm-dialog__icon--${tone}`"
        :data-test="`${testId}-icon`"
      >
        <q-icon :name="icon" />
      </div>
      <h2
        class="ui-confirm-dialog__title"
        :data-test="`${testId}-title`"
      >
        {{ title }}
      </h2>
      <p
        class="ui-confirm-dialog__message"
        :data-test="`${testId}-message`"
      >
        {{ message }}
      </p>
      <div
        v-if="$slots.default"
        class="ui-confirm-dialog__content"
        :data-test="`${testId}-content`"
      >
        <slot />
      </div>
      <div
        class="ui-confirm-dialog__actions"
        :data-test="`${testId}-actions`"
      >
        <ui-action-button
          :label="confirmLabel"
          :tone="tone"
          block
          :data-test="`${testId}-confirm`"
          @click="confirm"
        />
        <ui-action-button
          :label="cancelLabel"
          tone="secondary"
          block
          :data-test="`${testId}-cancel`"
          @click="cancel"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script>
import { defineComponent } from 'vue'
import UiActionButton from '../actions/uiActionButton.vue'
import { useSwipeToClose } from '../../composables/useSwipeToClose.js'

// Confirmation as a sheet from the bottom: solid surface, tone icon, confirm above cancel.
// Swiping it down, tapping beside it or the system back gesture cancel.

export default defineComponent({
  name: 'UiConfirmDialog',

  components: { UiActionButton },

  props: {
    modelValue: { type: Boolean, default: false },
    title: { type: String, required: true },
    message: { type: String, required: true },
    confirmLabel: { type: String, required: true },
    cancelLabel: { type: String, required: true },
    tone: {
      type: String,
      default: 'negative',
      validator: value => ['negative', 'warning', 'primary'].includes(value)
    },
    icon: { type: String, required: true },
    testId: { type: String, default: 'ui-confirm-dialog' }
  },

  emits: ['update:modelValue', 'confirm'],

  setup (props, { emit }) {
    const cancel = () => emit('update:modelValue', false)
    const confirm = () => {
      emit('confirm')
      cancel()
    }
    const swipe = useSwipeToClose({ direction: 'down', close: cancel, isOpen: () => props.modelValue })

    return { cancel, confirm, ...swipe }
  }
})
</script>

<style lang="scss">
// The dialog root and inner wrapper are rendered by Quasar, so the dialog is styled unscoped
.ui-confirm-dialog-root .q-dialog__backdrop {
  background: var(--ui-scrim);
  -webkit-backdrop-filter: blur(6px);
  backdrop-filter: blur(6px);
}

.ui-confirm-dialog-root .q-dialog__inner--bottom {
  padding: 0 var(--ui-space-small) max(var(--ui-space-small), env(safe-area-inset-bottom));
}

.ui-confirm-dialog-root .q-dialog__inner > .ui-confirm-dialog {
  box-sizing: border-box;
  width: 100%;
  max-width: 480px;
  max-height: 85vh;
  overflow-y: auto;
  padding: var(--ui-space-small) var(--ui-space-large) var(--ui-space-large);
  border-radius: var(--ui-radius-large);
  background: var(--ui-bg);
  box-shadow:
    inset 0 0 0 0.5px color-mix(in srgb, var(--ui-text) 14%, transparent),
    var(--ui-glass-shadow);
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  transition: transform 0.25s ease;
}

.body--light .ui-confirm-dialog-root .q-dialog__inner > .ui-confirm-dialog {
  background: var(--ui-white);
  box-shadow:
    inset 0 0 0 0.5px color-mix(in srgb, var(--ui-text) 8%, transparent),
    var(--ui-glass-shadow);
}

.ui-confirm-dialog-root .q-dialog__inner > .ui-confirm-dialog--dragging {
  transition: none;
}

.ui-confirm-dialog__grip {
  width: 36px;
  height: 5px;
  margin: 0 auto var(--ui-space-large);
  border-radius: var(--ui-radius-round);
  background: color-mix(in srgb, var(--ui-text) 22%, transparent);
}

.ui-confirm-dialog__icon {
  --ui-dialog-tone: var(--ui-negative);

  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  margin-bottom: var(--ui-space-small);
  border-radius: 50%;
  background: color-mix(in srgb, var(--ui-dialog-tone) 16%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ui-dialog-tone) 35%, transparent);
  color: var(--ui-dialog-tone);
  font-size: 26px;
}

.ui-confirm-dialog__icon--warning {
  --ui-dialog-tone: var(--ui-warning);
}

.ui-confirm-dialog__icon--primary {
  --ui-dialog-tone: var(--ui-accent);
}

.ui-confirm-dialog__title {
  margin: 0;
  font-size: var(--ui-font-text);
  font-weight: var(--ui-weight-medium);
  line-height: 1.25;
}

.ui-confirm-dialog__message {
  margin: var(--ui-space-small) 0 0;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
  line-height: 20px;
}

.ui-confirm-dialog__content {
  margin-top: var(--ui-space-large);
}

.ui-confirm-dialog__actions {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-small);
  margin-top: var(--ui-space-large);
}
</style>
