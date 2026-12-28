<template>
  <ui-side-menu
    :title="t('frame.menuTitle')"
    :items="items"
    :actions="actions"
    @select="select"
  >
    <template
      v-if="currentUser"
      #header
    >
      <account-menu-header :open="open" />
    </template>
    <template #backdrop>
      <img
        class="account-menu__image"
        :class="{ 'account-menu__image--items': items.length > 0 }"
        :src="menuImage"
        alt=""
        decoding="async"
      >
    </template>
    <template #footer>
      <ui-notice-banner
        v-if="accountError"
        tone="negative"
        :title="accountError.title"
        :description="accountError.description"
        data-test="account-error"
      />
      <ui-notice-banner
        v-if="localeError"
        tone="negative"
        :title="t('profile.localeFailed')"
        :description="localeError"
        data-test="account-locale-error"
      />
    </template>
    <template #setting>
      <ui-inline-choice
        v-if="currentUser"
        :model-value="currentUser.locale"
        :label="t('profile.language')"
        :icon="icons.navigation.language"
        :options="localeOptions"
        :disable="busy"
        test-id="account-locale"
        @update:model-value="selectLocale"
      />
    </template>
  </ui-side-menu>
  <ui-confirm-dialog
    v-model="signOutOpen"
    :title="t('profile.signOutTitle')"
    :message="t('profile.signOutMessage', unsentCount)"
    :confirm-label="t('profile.signOut')"
    :cancel-label="t('profile.cancel')"
    :tone="unsentCount > 0 ? 'negative' : 'primary'"
    :icon="icons.navigation.logout"
    test-id="account-sign-out-dialog"
    @confirm="confirmSignOut"
  />
  <ui-confirm-dialog
    v-model="deleteOpen"
    :title="t('profile.deleteTitle')"
    :message="deleteMessage"
    :confirm-label="t('profile.delete')"
    :cancel-label="t('profile.cancel')"
    :icon="icons.action.delete"
    test-id="account-delete-dialog"
    @confirm="confirmDelete"
  />
</template>

<script>
import { computed, defineComponent, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiConfirmDialog, UiInlineChoice, UiNoticeBanner, UiSideMenu, icons } from '@schwarzentracker/ui-kit'
import menuImage from '../../assets/menu.webp'
import { errorText, isUnanswered } from '../../api/errorText.js'
import { locales } from '../../i18n/index.js'
import { isOnline } from '../../offline/connectivity.js'
import { listEntries } from '../../offline/outbox.js'
import { syncNow } from '../../offline/sync.js'
import { changeLocale, currentUser } from '../../session/currentUser.js'
import { isSignInCanceled } from '../../session/providerLogin.js'
import { deleteAccount, session, signOut } from '../../session/session.js'
import AccountMenuHeader from './accountMenuHeader.vue'

// Side menu of the app: account of the user, entries of the app root, language, sign-out and account deletion
export default defineComponent({
  name: 'AccountMenu',

  components: { AccountMenuHeader, UiConfirmDialog, UiInlineChoice, UiNoticeBanner, UiSideMenu },

  props: {
    open: { type: Boolean, required: true },
    // Entries of UiSideMenu above the account actions
    items: { type: Array, required: true }
  },

  // navigate: an entry with a route was chosen
  emits: ['navigate'],

  setup (props, { emit }) {
    const { t } = useI18n()
    const localeOptions = computed(() => locales.map(locale => ({ value: locale, label: t(`profile.languages.${locale}`) })))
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

    // Errors of the last visit are gone with the next opening
    watch(() => props.open, () => {
      localeError.value = null
      accountError.value = null
    })

    const signOutOpen = ref(false)
    const unsentCount = ref(0)

    const askSignOut = async () => {
      accountError.value = null
      unsentCount.value = (await listEntries()).length
      signOutOpen.value = true
    }

    // The app root closes the menu as soon as the session is gone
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

    const actions = computed(() => [
      { value: 'signOut', label: t('profile.signOut'), icon: icons.navigation.logout, disable: busy.value },
      ...(canDelete.value ? [{ value: 'delete', label: t('profile.delete'), disable: busy.value }] : [])
    ])
    const actionHandlers = { signOut: askSignOut, delete: askDelete }
    const select = value => actionHandlers[value] ? actionHandlers[value]() : emit('navigate')

    return {
      t,
      icons,
      menuImage,
      currentUser,
      localeOptions,
      actions,
      select,
      localeError,
      selectLocale,
      busy,
      accountError,
      signOutOpen,
      unsentCount,
      confirmSignOut,
      deleteOpen,
      deleteMessage,
      confirmDelete
    }
  }
})
</script>

<style lang="scss">
// The gym of the start page, pale behind the entries: 264 x 968 px, as wide as the panel. The upper 68px of the wall
// are spare. Only a tablet is higher than the image, there the floor runs out
.account-menu__image {
  position: absolute;
  top: -68px;
  left: 0;
  width: 100%;
  opacity: 0.45;
  -webkit-mask-image: linear-gradient(180deg, var(--ui-navy-900) 90%, transparent);
  mask-image: linear-gradient(180deg, var(--ui-navy-900) 90%, transparent);
}

// A group of entries moves the free room down by its height, and the people with it
.account-menu__image--items {
  top: 0;
}
</style>
