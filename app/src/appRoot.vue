<template>
  <ui-app-frame>
    <template
      v-if="isAppRoute"
      #start
    >
      <ui-icon-button
        variant="glass"
        :label="t('frame.menu')"
        :icon="icons.navigation.menu"
        :count="failedCount"
        data-test="app-menu-button"
        @click="menuOpen = true"
      />
    </template>
    <template
      v-if="isAppRoute"
      #center
    >
      <ui-status-badge
        v-if="!isOnline"
        tone="warning"
        :label="t('frame.offline')"
        data-test="app-offline"
      />
      <ui-status-badge
        v-else-if="isSyncing"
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
        :model-value="route.meta.section ?? route.name"
        :items="navItems"
      />
    </template>
  </ui-app-frame>

  <ui-side-menu
    v-model="menuOpen"
    :title="t('frame.menuTitle')"
    :close-label="t('frame.closeMenu')"
    :items="menuItems"
    @select="selectMenuItem"
  />
  <ui-confirm-dialog
    v-model="confirmOpen"
    :title="t('logout.confirmTitle')"
    :message="t('logout.confirmMessage')"
    :confirm-label="t('logout.confirm')"
    :cancel-label="t('logout.cancel')"
    :icon="icons.status.warningOutline"
    @confirm="confirmLogout"
  />
</template>

<script>
import { computed, defineComponent, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  UiAppFrame, UiAppPage, UiConfirmDialog, UiEmptyState, UiIconButton, UiNavPill, UiSideMenu, UiStatusBadge, UiToast, icons
} from '@schwarzentracker/ui-kit'
import { isOnline } from './offline/connectivity.js'
import { isSyncing, syncBlocked } from './offline/sync.js'
import { useLogout } from './session/useLogout.js'
import { failedCount } from './outbox/unsentEntries.js'

export default defineComponent({
  name: 'AppRoot',

  components: { UiAppFrame, UiAppPage, UiConfirmDialog, UiEmptyState, UiIconButton, UiNavPill, UiSideMenu, UiStatusBadge, UiToast },

  setup () {
    const { t } = useI18n()
    const route = useRoute()
    const router = useRouter()
    const { confirmOpen, startLogout, confirmLogout } = useLogout()
    const menuOpen = ref(false)

    const navItems = computed(() => [
      { value: 'training', label: t('nav.training'), icon: icons.navigation.training, to: '/training' },
      { value: 'plans', label: t('nav.plans'), icon: icons.navigation.plans, to: '/plans' },
      { value: 'exercises', label: t('nav.exercises'), icon: icons.tracker.exercise, to: '/exercises' },
      { value: 'statistics', label: t('nav.statistics'), icon: icons.navigation.statistics, to: '/statistics' }
    ])

    // Public routes (login) and the start before the first navigation show the frame without menu, status and pill
    const isAppRoute = computed(() => route.matched.length > 0 && !route.meta.public)

    // "Nicht übertragen" only while the server rejected changes
    const unsentItem = computed(() => failedCount.value > 0
      ? [{ value: 'unsent', label: t('unsent.menu'), icon: icons.action.retry, to: '/unsent', count: failedCount.value }]
      : [])

    const menuItems = computed(() => [
      ...unsentItem.value,
      { value: 'profile', label: t('nav.profile'), icon: icons.navigation.profile, to: '/profile' },
      { value: 'logout', label: t('profile.logout'), icon: icons.navigation.logout }
    ])

    const selectMenuItem = (value) => {
      if (value === 'logout') {
        startLogout()
      }
    }

    // The session ended on the server; the stored data stays for the next login of the same user
    watch(syncBlocked, (reason) => {
      if (reason === 'auth') {
        router.push('/login')
      }
    })

    return {
      t, icons, route, isAppRoute, menuOpen, navItems, menuItems, failedCount, confirmOpen, isOnline, isSyncing, syncBlocked, selectMenuItem, confirmLogout
    }
  }
})
</script>
