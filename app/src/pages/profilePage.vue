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
    <ui-notice-banner
      v-if="logoutError"
      tone="negative"
      :title="t('profile.logoutFailed')"
      :description="logoutError"
      data-test="profile-logout-error"
    />
    <ui-action-button
      :label="t('profile.logout')"
      tone="negative"
      block
      data-test="profile-logout"
      @click="startLogout"
    />
  </ui-app-page>
</template>

<script>
import { defineComponent, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiActionButton, UiAppPage, UiCard, UiListGroup, UiListRow, UiNoticeBanner } from '@schwarzentracker/ui-kit'
import { errorText } from '../api/errorText.js'
import { locales } from '../i18n/index.js'
import { syncNow } from '../offline/sync.js'
import { changeLocale, currentUser, fullName } from '../session/currentUser.js'
import { useLogout } from '../session/useLogout.js'

export default defineComponent({
  name: 'ProfilePage',

  components: { UiActionButton, UiAppPage, UiCard, UiListGroup, UiListRow, UiNoticeBanner },

  setup () {
    const { t } = useI18n()
    const { logoutError, startLogout } = useLogout()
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

    // A failed logout is only reported until the profile is left
    onUnmounted(() => {
      logoutError.value = null
    })

    return { t, locales, currentUser, fullName, localeError, logoutError, selectLocale, startLogout }
  }
})
</script>
