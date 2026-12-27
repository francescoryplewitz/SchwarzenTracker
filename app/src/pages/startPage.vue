<template>
  <main class="start-page">
    <h1 class="start-page__title">
      <img
        :src="startImage"
        class="start-page__image"
        alt="SchwarzenTracker"
      >
    </h1>
    <div class="start-page__actions">
      <ui-notice-banner
        v-if="loginError"
        class="ui-glass"
        tone="negative"
        :title="t('start.loginFailed')"
        :description="loginError"
        data-test="start-login-error"
      />
      <ui-notice-banner
        v-else-if="sessionExpired"
        class="ui-glass"
        tone="warning"
        :title="t('start.expiredTitle')"
        :description="t('start.expiredDescription')"
        data-test="start-session-expired"
      />
      <login-card
        v-for="provider in providers"
        :key="provider"
        :provider="provider"
        :label="t(`start.${provider}`)"
        :loading="signingIn === provider"
        :disable="signingIn != null"
        @click="startSignIn(provider)"
      />
      <component
        :is="devLogin"
        v-if="devLogin"
      />
    </div>
    <ui-confirm-dialog
      v-model="discardOpen"
      :title="t('start.discardTitle')"
      :message="t('start.discardMessage', unsentCount)"
      :confirm-label="t('start.discard')"
      :cancel-label="t('start.cancel')"
      :icon="icons.action.delete"
      test-id="start-discard-dialog"
      @confirm="answerDiscard(true)"
    />
  </main>
</template>

<script>
import { defineComponent, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiConfirmDialog, UiNoticeBanner, icons } from '@schwarzentracker/ui-kit'
import { errorText } from '../api/errorText.js'
import startImage from '../assets/start.webp'
import DevLogin from '../components/session/devLogin.vue'
import LoginCard from '../components/session/loginCard.vue'
import { isSignInCanceled } from '../session/providerLogin.js'
import { sessionExpired, signIn } from '../session/session.js'

const providers = ['apple', 'google']

export default defineComponent({
  name: 'StartPage',

  components: { UiConfirmDialog, UiNoticeBanner, LoginCard },

  setup () {
    const { t } = useI18n()
    const signingIn = ref(null)
    const loginError = ref(null)
    // The production build drops the component together with this branch
    const devLogin = import.meta.env.DEV ? DevLogin : null

    // Another user left unsent entries on this device: only a clear yes deletes them
    const discardOpen = ref(false)
    const unsentCount = ref(0)
    let resolveDiscard = null
    const answerDiscard = answer => resolveDiscard(answer)
    const confirmDiscard = (count) => {
      unsentCount.value = count
      discardOpen.value = true
      return new Promise((resolve) => { resolveDiscard = resolve })
    }
    // Every way of closing the dialog that did not confirm before is a no
    watch(discardOpen, isOpen => isOpen || answerDiscard(false))

    // The app root leaves the page as soon as the session exists
    const startSignIn = async (provider) => {
      signingIn.value = provider
      loginError.value = null
      try {
        await signIn(provider, confirmDiscard)
      } catch (error) {
        loginError.value = isSignInCanceled(error) ? null : errorText(error)
      } finally {
        signingIn.value = null
      }
    }

    return {
      t,
      icons,
      startImage,
      providers,
      devLogin,
      sessionExpired,
      signingIn,
      loginError,
      startSignIn,
      discardOpen,
      unsentCount,
      answerDiscard
    }
  }
})
</script>

<style lang="scss">
// Fills the screen over the safe areas of the app frame, so the page owns its own ones.
// The image is a neon sign in a gym: glow and fade are the exception this page has from the flat kit surfaces
.start-page {
  position: fixed;
  inset: 0;
  display: flex;
  overflow-y: auto;
}

.start-page__title {
  margin: 0;
}

// Anchored at the top, so a small screen cuts off the floor and never the name
.start-page__image {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top;
  -webkit-mask-image: linear-gradient(180deg, var(--ui-navy-900) 62%, transparent 92%);
  mask-image: linear-gradient(180deg, var(--ui-navy-900) 62%, transparent 92%);
}

.start-page__actions {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-small);
  box-sizing: border-box;
  width: 100%;
  max-width: 440px;
  margin: auto auto 0;
  padding:
    calc(env(safe-area-inset-top) + var(--ui-space-large))
    calc(env(safe-area-inset-right) + var(--ui-space-large))
    calc(env(safe-area-inset-bottom) + var(--ui-space-large))
    calc(env(safe-area-inset-left) + var(--ui-space-large));
}

// The sign ends at 46 % of the image height, that is about as far down as the image is wide. Tablets upright: the
// image is only as wide as the height above the cards allows, its sides fade out
@media (min-aspect-ratio: 3/5) {
  .start-page__image {
    --start-page-sides: linear-gradient(90deg, transparent, var(--ui-navy-900) 7%, var(--ui-navy-900) 93%, transparent);
    --start-page-floor: linear-gradient(180deg, var(--ui-navy-900) 76%, transparent 96%);

    left: max(0px, calc(50% - (100vh - 280px) / 2));
    width: min(100%, calc(100vh - 280px));
    -webkit-mask-image: var(--start-page-sides), var(--start-page-floor);
    mask-image: var(--start-page-sides), var(--start-page-floor);
    -webkit-mask-composite: source-in;
    mask-composite: intersect;
  }
}

// Landscape: too low for sign and cards below each other, so the cards move beside the image
@media (min-aspect-ratio: 4/5) {
  .start-page__image {
    left: max(0px, calc(25% - 46vh));
    width: min(50%, 92vh);
    -webkit-mask-image: var(--start-page-sides);
    mask-image: var(--start-page-sides);
  }

  .start-page__actions {
    width: 50%;
    margin: auto max(0px, calc(25% - 220px)) auto auto;
    padding-left: var(--ui-space-large);
  }
}
</style>
