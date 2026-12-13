<template>
  <div
    class="ui-notice-banner"
    :class="`ui-notice-banner--${tone}`"
    :role="tone === 'info' ? 'status' : 'alert'"
    data-test="ui-notice-banner"
  >
    <q-icon
      :name="toneIcons[tone]"
      class="ui-notice-banner__icon"
    />
    <div class="ui-notice-banner__body">
      <div class="ui-notice-banner__title">
        {{ title }}
      </div>
      <div
        v-if="description"
        class="ui-notice-banner__description"
      >
        {{ description }}
      </div>
      <slot />
    </div>
  </div>
</template>

<script>
import { defineComponent } from 'vue'
import { icons } from '../../constants/icons.js'

const toneIcons = {
  info: icons.status.infoOutline,
  warning: icons.status.warningOutline,
  negative: icons.status.error
}

export default defineComponent({
  name: 'UiNoticeBanner',

  props: {
    title: { type: String, required: true },
    description: { type: String, default: undefined },
    tone: {
      type: String,
      default: 'info',
      validator: value => ['info', 'warning', 'negative'].includes(value)
    }
  },

  setup () {
    return { toneIcons }
  }
})
</script>

<style lang="scss">
.ui-notice-banner {
  display: flex;
  gap: var(--ui-space-3);
  padding: var(--ui-space-3) 14px;
  border-radius: var(--ui-radius-button);
  color: var(--ui-text);
  font-size: var(--ui-font-14);
  line-height: 1.45;
}

.ui-notice-banner__icon {
  flex: none;
  font-size: 20px;
  line-height: 1.1;
}

.ui-notice-banner__title {
  font-weight: var(--ui-weight-medium);
}

@each $tone in info, warning, negative {
  .ui-notice-banner--#{$tone} {
    background: var(--ui-#{$tone}-soft);

    .ui-notice-banner__icon {
      color: var(--ui-#{$tone});
    }
  }
}

.ui-notice-banner--negative {
  box-shadow: inset 0 0 0 1px var(--ui-negative);
}
</style>
