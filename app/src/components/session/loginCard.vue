<template>
  <button
    type="button"
    class="login-card"
    :class="`login-card--${provider}`"
    :disabled="disable"
    :aria-busy="loading"
    :data-test="`login-card-${provider}`"
    @click="$emit('click')"
  >
    <span class="login-card__tile">
      <img
        :src="logos[provider]"
        class="login-card__logo"
        alt=""
      >
    </span>
    <span class="login-card__label">{{ label }}</span>
    <q-spinner
      v-if="loading"
      class="login-card__end"
      :data-test="`login-card-${provider}-loading`"
    />
    <svg
      v-else
      class="login-card__end"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        d="M4 12h15M13 6l6 6-6 6"
      />
    </svg>
  </button>
</template>

<script>
import { defineComponent } from 'vue'
import appleLogo from '../../assets/apple.svg'
import googleLogo from '../../assets/google.svg'

const logos = { apple: appleLogo, google: googleLogo }

export default defineComponent({
  name: 'LoginCard',

  props: {
    provider: { type: String, required: true },
    label: { type: String, required: true },
    // This card's sign-in is running
    loading: { type: Boolean, default: false },
    disable: { type: Boolean, default: false }
  },

  emits: ['click'],

  setup () {
    return { logos }
  }
})
</script>

<style lang="scss">
.login-card {
  // The tile keeps the same distance to the top, left and bottom edge of the card
  --login-card-inset: 10px;

  display: flex;
  align-items: center;
  gap: var(--ui-space-large);
  width: 100%;
  padding: var(--login-card-inset) var(--ui-space-large) var(--login-card-inset) var(--login-card-inset);
  border: 0;
  border-radius: var(--ui-radius-large);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
  font-weight: var(--ui-weight-medium);
  text-align: start;
  cursor: pointer;

  &:disabled {
    cursor: default;
  }

  &:disabled:not([aria-busy='true']) {
    opacity: 0.5;
  }
}

.login-card--apple {
  background: var(--ui-white);
  color: var(--ui-navy-900);

  .login-card__tile {
    background: var(--ui-navy-900);
  }

  .login-card__end {
    color: var(--ui-mint);
  }
}

.login-card--google {
  background: var(--ui-glass-fill);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ui-white) 18%, transparent);
  color: var(--ui-text);
  -webkit-backdrop-filter: var(--ui-glass-blur);
  backdrop-filter: var(--ui-glass-blur);

  .login-card__tile {
    background: var(--ui-white);
  }
}

.login-card__tile {
  display: grid;
  flex: none;
  place-items: center;
  width: var(--ui-touch-min);
  height: var(--ui-touch-min);
  // Concentric with the corner of the card
  border-radius: calc(var(--ui-radius-large) - var(--login-card-inset));
}

.login-card__logo {
  width: 22px;
  height: 22px;
}

.login-card__label {
  flex: 1;
  min-width: 0;
}

.login-card__end {
  flex: none;
  width: 22px;
  height: 22px;
}
</style>
