<template>
  <ui-notice-banner
    v-if="failedCount > 0"
    tone="negative"
    :title="t('unsent.notice.title', failedCount)"
    :description="t('unsent.notice.description', failedCount)"
    data-test="unsent-notice"
  >
    <ui-action-button
      tone="link"
      :label="t('unsent.notice.show')"
      to="/unsent"
      data-test="unsent-notice-show"
    />
  </ui-notice-banner>
</template>

<script>
import { defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiActionButton, UiNoticeBanner } from '@schwarzentracker/ui-kit'
import { failedCount } from '../outbox/unsentEntries.js'

export default defineComponent({
  name: 'UnsentNotice',

  components: { UiActionButton, UiNoticeBanner },

  setup () {
    const { t } = useI18n()
    return { t, failedCount }
  }
})
</script>
