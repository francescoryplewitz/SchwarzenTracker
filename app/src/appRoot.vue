<template>
  <ui-app-frame
    v-model:menu-open="menuOpen"
    :menu-close-label="t('frame.menuClose')"
  >
    <template
      v-if="isAppRoute"
      #menu
    >
      <account-menu
        :open="menuOpen"
        :items="menuItems"
        @navigate="menuOpen = false"
      />
    </template>
    <template
      v-if="isAppRoute && (!isOnline || isSyncing)"
      #status
    >
      <ui-status-badge
        v-if="!isOnline"
        tone="warning"
        :label="t('frame.offline')"
        data-test="app-offline"
      />
      <ui-status-badge
        v-else
        tone="info"
        :label="t('frame.syncing')"
        data-test="app-syncing"
      />
    </template>
    <ui-app-page
      v-if="isAppRoute && syncBlocked === 'update'"
      :title="t('update.pageTitle')"
    >
      <ui-empty-state
        :title="t('update.title')"
        :description="t('update.description')"
        :icon="icons.status.warningOutline"
        data-test="app-update-required"
      />
    </ui-app-page>
    <router-view v-else />
    <ui-toast />
    <template
      v-if="isAppRoute && !route.meta.hideNav"
      #bottom
    >
      <ui-nav-pill
        :model-value="route.name"
        :items="navItems"
      />
    </template>
  </ui-app-frame>
</template>

<script>
import { computed, defineComponent, onBeforeUnmount, ref, watch } from 'vue'
import { App } from '@capacitor/app'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  UiAppFrame, UiAppPage, UiEmptyState, UiNavPill, UiStatusBadge, UiToast, icons
} from '@schwarzentracker/ui-kit'
import { isOnline } from './offline/connectivity.js'
import { isSyncing, syncBlocked } from './offline/sync.js'
import { failedCount } from './outbox/unsentEntries.js'
import { session } from './session/session.js'
import AccountMenu from './components/session/accountMenu.vue'

export default defineComponent({
  name: 'AppRoot',

  components: { AccountMenu, UiAppFrame, UiAppPage, UiEmptyState, UiNavPill, UiStatusBadge, UiToast },

  setup () {
    const { t } = useI18n()
    const route = useRoute()
    const router = useRouter()
    const menuOpen = ref(false)

    const navItems = computed(() => [
      { value: 'training', label: t('nav.training'), icon: icons.navigation.training, to: '/training' },
      { value: 'plans', label: t('nav.plans'), icon: icons.navigation.plans, to: '/plans' },
      { value: 'exercises', label: t('nav.exercises'), icon: icons.tracker.exercise, to: '/exercises' },
      { value: 'statistics', label: t('nav.statistics'), icon: icons.navigation.statistics, to: '/statistics' }
    ])

    // Before the first navigation and on the start page the frame shows no menu, status and pill
    const isAppRoute = computed(() => route.matched.length > 0 && !route.meta.signedOut)

    // Sign-in, sign-out and an expired session switch between the start page and the app
    watch(session, () => {
      menuOpen.value = false
      router.replace(session.value == null ? '/start' : '/training')
    })

    // "Nicht übertragen" only while the server rejected changes
    const menuItems = computed(() => failedCount.value > 0
      ? [{ value: 'unsent', label: t('unsent.menu'), icon: icons.action.retry, to: '/unsent', count: failedCount.value }]
      : [])

    // The Android back gesture closes the menu: with a page before this one it is a navigation, otherwise only an event
    const stopGuard = router.beforeEach(() => {
      const wasOpen = menuOpen.value
      menuOpen.value = false
      return !wasOpen
    })
    const backListener = App.addListener('backButton', ({ canGoBack }) => {
      // A dialog above the menu takes the gesture and closes itself
      if (!canGoBack && !document.querySelector('.q-dialog')) {
        menuOpen.value = false
      }
    })
    onBeforeUnmount(async () => {
      stopGuard()
      await (await backListener).remove()
    })

    return {
      t, icons, route, isAppRoute, menuOpen, navItems, menuItems, isOnline, isSyncing, syncBlocked
    }
  }
})
</script>
