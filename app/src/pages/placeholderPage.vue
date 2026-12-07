<template>
  <ui-app-page :title="t(`placeholder.${section}.title`)">
    <ui-empty-state
      :title="t('placeholder.comingSoon')"
      :description="t(`placeholder.${section}.description`)"
      :icon="sectionIcons[section]"
    />
  </ui-app-page>
</template>

<script>
import { defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiAppPage, UiEmptyState, icons } from '@schwarzentracker/ui-kit'

const sectionIcons = {
  training: icons.navigation.training,
  plans: icons.navigation.plans,
  statistics: icons.navigation.statistics
}

export default defineComponent({
  name: 'PlaceholderPage',

  components: { UiAppPage, UiEmptyState },

  props: {
    section: { type: String, required: true }
  },

  setup () {
    const { t } = useI18n()
    return { t, sectionIcons }
  }
})
</script>
