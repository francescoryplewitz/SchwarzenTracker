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
  />
</template>

<script>
import { computed, defineComponent, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  UiAppFrame, UiAppPage, UiEmptyState, UiIconButton, UiNavPill, UiSideMenu, UiStatusBadge, UiToast, icons
} from '@schwarzentracker/ui-kit'
import { isOnline } from './offline/connectivity.js'
import { isSyncing, syncBlocked } from './offline/sync.js'
import { failedCount } from './outbox/unsentEntries.js'

export default defineComponent({
  name: 'AppRoot',

  components: { UiAppFrame, UiAppPage, UiEmptyState, UiIconButton, UiNavPill, UiSideMenu, UiStatusBadge, UiToast },

  setup () {
    const { t } = useI18n()
    const route = useRoute()
    const menuOpen = ref(false)

    const navItems = computed(() => [
      { value: 'training', label: t('nav.training'), icon: icons.navigation.training, to: '/training' },
      { value: 'plans', label: t('nav.plans'), icon: icons.navigation.plans, to: '/plans' },
      { value: 'exercises', label: t('nav.exercises'), icon: icons.tracker.exercise, to: '/exercises' },
      { value: 'statistics', label: t('nav.statistics'), icon: icons.navigation.statistics, to: '/statistics' }
    ])

    // Before the first navigation the frame shows no menu, status and pill
    const isAppRoute = computed(() => route.matched.length > 0)

    // "Nicht übertragen" only while the server rejected changes
    const unsentItem = computed(() => failedCount.value > 0
      ? [{ value: 'unsent', label: t('unsent.menu'), icon: icons.action.retry, to: '/unsent', count: failedCount.value }]
      : [])

    const menuItems = computed(() => [
      ...unsentItem.value,
      { value: 'profile', label: t('nav.profile'), icon: icons.navigation.profile, to: '/profile' }
    ])

    return {
      t, icons, route, isAppRoute, menuOpen, navItems, menuItems, failedCount, isOnline, isSyncing, syncBlocked
    }
  }
})
</script>
