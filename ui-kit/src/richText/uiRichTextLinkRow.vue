<template>
  <div class="ui-rich-text-link-row">
    <input
      ref="inputRef"
      class="ui-rich-text-link-row__input"
      type="url"
      inputmode="url"
      :value="modelValue"
      :placeholder="labels.linkUrl"
      :aria-label="labels.linkUrl"
      :data-test="`${testId}-link-url`"
      @input="$emit('update:modelValue', $event.target.value)"
      @keydown.enter.prevent="$emit('apply')"
      @keydown.escape.prevent="$emit('close')"
    >
    <ui-icon-button
      v-if="canUnlink"
      :label="labels.unlink"
      :icon="icons.richText.unlink"
      :data-test="`${testId}-unlink`"
      @mousedown.prevent
      @click="$emit('unlink')"
    />
    <ui-icon-button
      variant="tint"
      :label="labels.linkApply"
      :icon="icons.form.check"
      :data-test="`${testId}-link-apply`"
      @mousedown.prevent
      @click="$emit('apply')"
    />
  </div>
</template>

<script>
import { defineComponent, onMounted, ref } from 'vue'
import { UiIconButton } from '../components/actions/index.js'
import { icons } from '../constants/icons.js'

export default defineComponent({
  name: 'UiRichTextLinkRow',

  components: { UiIconButton },

  props: {
    modelValue: { type: String, required: true },
    labels: { type: Object, required: true },
    canUnlink: { type: Boolean, required: true },
    testId: { type: String, required: true }
  },

  emits: ['update:modelValue', 'apply', 'unlink', 'close'],

  setup () {
    const inputRef = ref(null)

    onMounted(() => {
      inputRef.value.focus()
    })

    return { icons, inputRef }
  }
})
</script>

<style lang="scss">
.ui-rich-text-link-row {
  display: flex;
  align-items: center;
  gap: var(--ui-space-1);
  padding: var(--ui-space-1) var(--ui-space-1) var(--ui-space-1) var(--ui-space-3);
  border-bottom: 1px solid var(--ui-line);
}

.ui-rich-text-link-row__input {
  flex: 1;
  min-width: 0;
  min-height: var(--ui-touch-min);
  padding: 0 var(--ui-space-3);
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius-sm);
  background: var(--ui-bg);
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-15);
  outline: none;

  &::placeholder {
    color: var(--ui-text-muted);
  }

  &:focus {
    border-color: var(--ui-accent);
  }
}
</style>
