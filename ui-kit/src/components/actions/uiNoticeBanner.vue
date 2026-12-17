<template>
  <component
    :is="to ? 'router-link' : 'div'"
    :to="to"
    class="ui-notice-banner"
    :class="`ui-notice-banner--${tone}`"
    :role="tone === 'info' ? 'status' : 'alert'"
    data-test="ui-notice-banner"
  >
    <q-icon
      :name="toneIcons[tone]"
      class="ui-notice-banner__icon"
    />
    <span class="ui-notice-banner__body">
      <span class="ui-notice-banner__title">{{ title }}</span>
      <span
        v-if="description"
        class="ui-notice-banner__description"
      >{{ description }}</span>
    </span>
    <q-icon
      v-if="to"
      class="ui-notice-banner__chevron"
      :name="icons.navigation.chevronRight"
      data-test="ui-notice-banner-chevron"
    />
  </component>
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
    },
    // The whole banner opens this route; a chevron shows it
    to: { type: [String, Object], default: undefined }
  },

  setup () {
    return { icons, toneIcons }
  }
})
</script>

<style lang="scss">
// Calm surface, the tone shows only in the left edge and the icon
.ui-notice-banner {
  display: flex;
  align-items: center;
  gap: var(--ui-space-large);
  min-height: 72px;
  padding: var(--ui-space-large);
  border-radius: var(--ui-radius-large);
  background: var(--ui-group);
  box-shadow: inset 3px 0 0 var(--ui-notice-tone);
  color: var(--ui-text);
  font-size: var(--ui-font-text);
  line-height: 1.35;
  text-decoration: none;
}

.ui-notice-banner__icon {
  flex: none;
  color: var(--ui-notice-tone);
  font-size: 30px;
}

.ui-notice-banner__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0;
  min-width: 0;
}

.ui-notice-banner__title {
  font-weight: var(--ui-weight-medium);
}

.ui-notice-banner__description {
  color: var(--ui-text-muted);
}

.ui-notice-banner__chevron {
  flex: none;
  color: var(--ui-text-muted);
  font-size: 22px;
}

@each $tone in info, warning, negative {
  .ui-notice-banner--#{$tone} {
    --ui-notice-tone: var(--ui-#{$tone});
  }
}
</style>
