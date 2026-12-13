<template>
  <ui-notice-banner
    v-if="messages.length"
    :title="title"
    tone="negative"
    class="ui-validation-summary"
  >
    <ul class="ui-validation-summary__messages">
      <li
        v-for="message in messages"
        :key="message"
        data-test="ui-validation-summary-message"
      >
        {{ message }}
      </li>
    </ul>
  </ui-notice-banner>
</template>

<script>
import { defineComponent } from 'vue'
import UiNoticeBanner from './uiNoticeBanner.vue'

export default defineComponent({
  name: 'UiValidationSummary',

  components: { UiNoticeBanner },

  props: {
    title: { type: String, required: true },
    messages: { type: Array, required: true }
  }
})
</script>

<style lang="scss">
.ui-validation-summary__messages {
  margin: 6px 0 0 18px;
  padding: 0;
  font-size: var(--ui-font-13);
  line-height: 1.5;
}
</style>
