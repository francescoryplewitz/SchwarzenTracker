<template>
  <q-icon
    class="ui-icon"
    :name="name"
    :role="label ? 'img' : 'presentation'"
    :aria-label="label"
    :aria-hidden="label ? undefined : 'true'"
  />
</template>

<script>
import { defineComponent } from 'vue'

// Free standing icon in the flow of a text; inherits font size and colour. Actions use UiIconButton
export default defineComponent({
  name: 'UiIcon',

  props: {
    // From the icons registry
    name: { type: String, required: true },
    // Accessible name; without it the icon is decoration and hidden from screen readers
    label: { type: String, default: undefined }
  }
})
</script>
