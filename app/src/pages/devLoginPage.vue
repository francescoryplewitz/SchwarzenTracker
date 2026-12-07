<template>
  <ui-app-page
    :title="t('login.title')"
    :subtitle="t('login.subtitle')"
  >
    <div
      v-if="loading"
      class="flex flex-center q-pa-lg"
      data-test="dev-login-loading"
    >
      <q-spinner
        size="32px"
        :aria-label="t('login.loading')"
      />
    </div>
    <ui-notice-banner
      v-else-if="loadError"
      tone="negative"
      :title="t('login.loadFailed')"
      :description="loadError"
      data-test="dev-login-load-error"
    >
      <ui-action-button
        :label="t('login.retry')"
        tone="secondary"
        data-test="dev-login-retry"
        @click="load"
      />
    </ui-notice-banner>
    <ui-empty-state
      v-else-if="users.length === 0"
      :title="t('login.emptyTitle')"
      :description="t('login.emptyDescription')"
      :icon="icons.navigation.profileOutline"
    />
    <template v-else>
      <ui-notice-banner
        v-if="loginError"
        tone="negative"
        :title="t('login.loginFailed')"
        :description="loginError"
        data-test="dev-login-error"
      />
      <ui-list-group>
        <ui-list-row
          v-for="user in users"
          :key="user.id"
          :label="fullName(user)"
          :value="user.email"
          :icon="icons.navigation.profileOutline"
          chevron
          :test-id="`dev-login-user-${user.id}`"
          @click="login(user)"
        />
      </ui-list-group>
    </template>
  </ui-app-page>
</template>

<script>
import { defineComponent, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { UiActionButton, UiAppPage, UiEmptyState, UiListGroup, UiListRow, UiNoticeBanner, icons } from '@schwarzentracker/ui-kit'
import { errorText } from '../api/errorText.js'
import { fullName, loadDevUsers, loginAs } from '../session/currentUser.js'

export default defineComponent({
  name: 'DevLoginPage',

  components: { UiActionButton, UiAppPage, UiEmptyState, UiListGroup, UiListRow, UiNoticeBanner },

  setup () {
    const { t } = useI18n()
    const router = useRouter()
    const users = ref([])
    const loading = ref(true)
    const loadError = ref(null)
    const loginError = ref(null)

    const load = async () => {
      loading.value = true
      loadError.value = null
      try {
        users.value = await loadDevUsers()
      } catch (error) {
        loadError.value = errorText(error)
      } finally {
        loading.value = false
      }
    }

    const login = async (user) => {
      loginError.value = null
      try {
        await loginAs(user)
        await router.push('/training')
      } catch (error) {
        loginError.value = errorText(error)
      }
    }

    onMounted(load)

    return { t, icons, users, loading, loadError, loginError, fullName, load, login }
  }
})
</script>
