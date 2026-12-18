<template>
  <ui-notice-banner
    v-if="failedCount > 0"
    tone="negative"
    :title="t('unsent.notice.title', failedCount)"
    :description="t('unsent.notice.description', failedCount)"
    to="/unsent"
    data-test="unsent-notice"
  />
</template>

<script>
import { defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiNoticeBanner } from '@schwarzentracker/ui-kit'
import { failedCount } from '../outbox/unsentEntries.js'

export default defineComponent({
  name: 'UnsentNotice',

  components: { UiNoticeBanner },

  setup () {
    const { t } = useI18n()
    return { t, failedCount }
  }
})
</script>
