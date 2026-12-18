<template>
  <button
    type="button"
    class="ui-check-button"
    :class="{ 'ui-check-button--on': checked }"
    :aria-label="label"
    :aria-pressed="checked ? 'true' : 'false'"
    :data-test="testId"
    @click="$emit('toggle')"
  >
    <q-icon :name="icons.form.check" />
  </button>
</template>

<script>
import { defineComponent } from 'vue'
import { icons } from '../../constants/icons.js'

export default defineComponent({
  name: 'UiCheckButton',

  props: {
    checked: { type: Boolean, required: true },
    // Accessible name, e.g. "Satz 4 abhaken"
    label: { type: String, required: true },
    testId: { type: String, default: 'ui-check-button' }
  },

  emits: ['toggle'],

  setup () {
    return { icons }
  }
})
</script>

<style lang="scss">
// Round check like the toggles: an open ring, mint once done
.ui-check-button {
  display: grid;
  flex: none;
  place-items: center;
  width: var(--ui-touch-min);
  height: var(--ui-touch-min);
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  box-shadow: inset 0 0 0 2px var(--ui-line-strong);
  color: transparent;
  font-size: 22px;
  cursor: pointer;
}

.ui-check-button--on {
  background: var(--ui-accent);
  box-shadow: none;
  color: var(--ui-primary-on);
}

.ui-check-button:focus-visible {
  outline: 2px solid var(--ui-accent);
  outline-offset: 2px;
}
</style>
