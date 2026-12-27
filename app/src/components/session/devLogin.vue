<template>
  <ui-action-button
    :label="t('start.devUser')"
    tone="secondary"
    plain
    block
    data-test="dev-login"
    @click="startDevSession"
  />
</template>

<script>
import { defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiActionButton } from '@schwarzentracker/ui-kit'
import { startDevSession } from '../../session/session.js'

export default defineComponent({
  name: 'DevLogin',

  components: { UiActionButton },

  setup () {
    const { t } = useI18n()
    return { t, startDevSession }
  }
})
</script>
