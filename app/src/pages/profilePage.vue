<template>
  <ui-app-page :title="t('profile.title')">
    <template v-if="currentUser">
      <ui-card
        :title="fullName(currentUser)"
        test-id="profile-user"
      >
        <template #meta>
          {{ currentUser.email }}
        </template>
      </ui-card>
      <ui-list-group :caption="t('profile.language')">
        <ui-list-row
          v-for="locale in locales"
          :key="locale"
          :label="t(`profile.languages.${locale}`)"
          :selected="currentUser.locale === locale"
          :test-id="`profile-locale-${locale}`"
          @click="selectLocale(locale)"
        />
      </ui-list-group>
      <ui-notice-banner
        v-if="localeError"
        tone="negative"
        :title="t('profile.localeFailed')"
        :description="localeError"
        data-test="profile-locale-error"
      />
    </template>
  </ui-app-page>
</template>

<script>
import { defineComponent, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiAppPage, UiCard, UiListGroup, UiListRow, UiNoticeBanner } from '@schwarzentracker/ui-kit'
import { errorText } from '../api/errorText.js'
import { locales } from '../i18n/index.js'
import { syncNow } from '../offline/sync.js'
import { changeLocale, currentUser, fullName } from '../session/currentUser.js'

export default defineComponent({
  name: 'ProfilePage',

  components: { UiAppPage, UiCard, UiListGroup, UiListRow, UiNoticeBanner },

  setup () {
    const { t } = useI18n()
    const localeError = ref(null)

    const selectLocale = async (locale) => {
      localeError.value = null
      try {
        await changeLocale(locale)
        // System exercises come in the profile language with the next snapshot
        syncNow().catch(error => console.warn('Sync after locale change failed', error))
      } catch (error) {
        localeError.value = errorText(error)
      }
    }

    return { t, locales, currentUser, fullName, localeError, selectLocale }
  }
})
</script>
