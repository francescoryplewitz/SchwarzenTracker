<template>
  <q-dialog
    :model-value="modelValue"
    persistent
    class="ui-confirm-dialog-root"
  >
    <div
      class="ui-confirm-dialog ui-glass--liquid"
      role="alertdialog"
      :aria-label="title"
      :data-test="testId"
    >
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
        :class="{ 'ui-confirm-dialog__actions--stacked': stacked }"
        :data-test="`${testId}-actions`"
      >
        <ui-action-button
          :label="cancelLabel"
          tone="secondary"
          :data-test="`${testId}-cancel`"
          @click="$emit('update:modelValue', false)"
        />
        <ui-action-button
          :label="confirmLabel"
          :tone="tone"
          :data-test="`${testId}-confirm`"
          @click="confirm"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script>
import { defineComponent } from 'vue'
import UiActionButton from '../actions/uiActionButton.vue'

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
      validator: value => ['negative', 'primary'].includes(value)
    },
    icon: { type: String, required: true },
    // Actions below each other, confirm on top (long labels like "Trotzdem beenden")
    stacked: { type: Boolean, default: false },
    testId: { type: String, default: 'ui-confirm-dialog' }
  },

  emits: ['update:modelValue', 'confirm'],

  setup (props, { emit }) {
    const confirm = () => {
      emit('confirm')
      emit('update:modelValue', false)
    }

    return { confirm }
  }
})
</script>

<style lang="scss">
// The dialog root and inner wrapper are rendered by Quasar, so the dialog is styled unscoped
.ui-confirm-dialog-root .q-dialog__backdrop {
  background: var(--ui-scrim);
}

.ui-confirm-dialog-root .q-dialog__inner.q-dialog__inner--minimized {
  padding:
    max(var(--ui-space-5), env(safe-area-inset-top))
    max(var(--ui-space-5), env(safe-area-inset-right))
    max(var(--ui-space-5), env(safe-area-inset-bottom))
    max(var(--ui-space-5), env(safe-area-inset-left));
}

.ui-confirm-dialog-root .q-dialog__inner > .ui-confirm-dialog {
  box-sizing: border-box;
  width: 100%;
  max-width: 400px;
  padding: var(--ui-space-6) var(--ui-space-5) var(--ui-space-5);
  border-radius: var(--ui-radius-panel);
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  text-align: center;
}

.ui-confirm-dialog__icon {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  margin: 0 auto var(--ui-space-3);
  border-radius: 50%;
  font-size: 26px;
}

.ui-confirm-dialog__icon--negative {
  background: var(--ui-negative-soft);
  color: var(--ui-negative);
}

.ui-confirm-dialog__icon--primary {
  background: var(--ui-accent-soft);
  color: var(--ui-accent-text);
}

.ui-confirm-dialog__title {
  margin: 0;
  font-size: var(--ui-font-20);
  font-weight: var(--ui-weight-regular);
  line-height: 1.25;
  letter-spacing: normal;
}

.ui-confirm-dialog__message {
  margin: 6px 0 0;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-14);
  line-height: 20px;
}

.ui-confirm-dialog__content {
  margin-top: var(--ui-space-3);
  text-align: left;
}

.ui-confirm-dialog__actions {
  display: flex;
  gap: var(--ui-space-3);
  margin-top: var(--ui-space-5);

  > .q-btn {
    flex: 1;
  }

  // A destructive confirmation is filled red, unlike the soft negative button elsewhere (UI-03)
  > .q-btn.ui-action-button--negative {
    background: var(--ui-negative);
    color: var(--ui-on-tone);
  }
}

.ui-confirm-dialog__actions--stacked {
  flex-direction: column-reverse;
}
</style>
