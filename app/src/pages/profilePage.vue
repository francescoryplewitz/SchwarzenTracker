<template>
  <ui-app-page :title="t('profile.title')">
    <template v-if="currentUser">
      <ui-card
        :title="fullName(currentUser) || t('profile.account')"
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
          :clickable="!busy"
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
      v-if="accountError"
      tone="negative"
      :title="accountError.title"
      :description="accountError.description"
      data-test="profile-account-error"
    />
    <ui-action-button
      class="ui-mt-large"
      :label="t('profile.signOut')"
      :icon="icons.navigation.logout"
      tone="secondary"
      block
      :disable="busy"
      data-test="profile-sign-out"
      @click="askSignOut"
    />
    <ui-action-button
      v-if="canDelete"
      :label="t('profile.delete')"
      tone="negative"
      plain
      block
      :disable="busy"
      data-test="profile-delete"
      @click="askDelete"
    />
    <ui-confirm-dialog
      v-model="signOutOpen"
      :title="t('profile.signOutTitle')"
      :message="t('profile.signOutMessage', unsentCount)"
      :confirm-label="t('profile.signOut')"
      :cancel-label="t('profile.cancel')"
      :tone="unsentCount > 0 ? 'negative' : 'primary'"
      :icon="icons.navigation.logout"
      test-id="profile-sign-out-dialog"
      @confirm="confirmSignOut"
    />
    <ui-confirm-dialog
      v-model="deleteOpen"
      :title="t('profile.deleteTitle')"
      :message="deleteMessage"
      :confirm-label="t('profile.delete')"
      :cancel-label="t('profile.cancel')"
      :icon="icons.action.delete"
      test-id="profile-delete-dialog"
      @confirm="confirmDelete"
    />
  </ui-app-page>
</template>

<script>
import { computed, defineComponent, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  UiActionButton, UiAppPage, UiCard, UiConfirmDialog, UiListGroup, UiListRow, UiNoticeBanner, icons
} from '@schwarzentracker/ui-kit'
import { errorText, isUnanswered } from '../api/errorText.js'
import { locales } from '../i18n/index.js'
import { isOnline } from '../offline/connectivity.js'
import { listEntries } from '../offline/outbox.js'
import { syncNow } from '../offline/sync.js'
import { changeLocale, currentUser, fullName } from '../session/currentUser.js'
import { isSignInCanceled } from '../session/providerLogin.js'
import { deleteAccount, session, signOut } from '../session/session.js'

export default defineComponent({
  name: 'ProfilePage',

  components: { UiActionButton, UiAppPage, UiCard, UiConfirmDialog, UiListGroup, UiListRow, UiNoticeBanner },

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

    const busy = ref(false)
    const accountError = ref(null)

    const signOutOpen = ref(false)
    const unsentCount = ref(0)

    const askSignOut = async () => {
      accountError.value = null
      unsentCount.value = (await listEntries()).length
      signOutOpen.value = true
    }

    // The app root leaves the page as soon as the session is gone
    const confirmSignOut = async () => {
      busy.value = true
      try {
        await signOut()
      } catch (error) {
        accountError.value = { title: t('profile.signOutFailed'), description: errorText(error) }
      } finally {
        busy.value = false
      }
    }

    // The mock user of the development backend is shared and stays
    const canDelete = computed(() => session.value?.provider !== 'dev')
    const deleteOpen = ref(false)
    const deleteMessage = computed(() => session.value?.provider === 'apple'
      ? `${t('profile.deleteMessage')} ${t('profile.deleteWithApple')}`
      : t('profile.deleteMessage'))

    const showDeleteError = (description) => {
      accountError.value = { title: t('profile.deleteFailed'), description }
    }
    const showDeleteUnconfirmed = () => {
      accountError.value = { title: t('profile.deleteUnconfirmed'), description: t('profile.deleteUnconfirmedDescription') }
    }

    const askDelete = () => {
      accountError.value = null
      if (isOnline.value) {
        deleteOpen.value = true
      } else {
        showDeleteError(t('errors.NETWORK'))
      }
    }

    // 403 means the confirmation came from another Apple ID
    const deleteErrorText = error => error.response?.status === 403 ? t('profile.deleteForbidden') : errorText(error)

    const confirmDelete = async () => {
      busy.value = true
      try {
        await deleteAccount()
      } catch (error) {
        if (isUnanswered(error)) {
          showDeleteUnconfirmed()
        } else if (!isSignInCanceled(error)) {
          showDeleteError(deleteErrorText(error))
        }
      } finally {
        busy.value = false
      }
    }

    return {
      t,
      icons,
      locales,
      currentUser,
      fullName,
      localeError,
      selectLocale,
      busy,
      accountError,
      signOutOpen,
      unsentCount,
      askSignOut,
      confirmSignOut,
      canDelete,
      deleteOpen,
      deleteMessage,
      askDelete,
      confirmDelete
    }
  }
})
</script>
