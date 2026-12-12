<template>
  <component
    :is="to ? 'router-link' : 'div'"
    :to="to"
    class="ui-card"
    :class="{ 'ui-card--accent': accent, 'ui-card--highlight': highlight, 'ui-card--link': to }"
    :data-test="testId"
  >
    <div class="ui-card__body">
      <div class="ui-card__head">
        <h3
          class="ui-card__title"
          :data-test="`${testId}-title`"
        >
          {{ title }}
        </h3>
        <slot name="badge" />
      </div>
      <div
        v-if="$slots.meta"
        class="ui-card__meta"
        :data-test="`${testId}-meta`"
      >
        <slot name="meta" />
      </div>
      <slot />
    </div>
    <div
      v-if="$slots.footer"
      class="ui-card__footer"
      :data-test="`${testId}-footer`"
    >
      <slot name="footer" />
    </div>
  </component>
</template>

<script>
import { defineComponent } from 'vue'

export default defineComponent({
  name: 'UiCard',

  props: {
    title: { type: String, required: true },
    accent: { type: Boolean, default: false },
    // Mint glow from the top, e.g. the card with new records
    highlight: { type: Boolean, default: false },
    to: { type: [String, Object], default: undefined },
    testId: { type: String, default: 'ui-card' }
  }
})
</script>

<style lang="scss">
.ui-card {
  position: relative;
  display: block;
  overflow: hidden;
  border-radius: var(--ui-radius-card);
  background: var(--ui-surface);
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  text-decoration: none;
}

.ui-card--accent::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 3px;
  background: var(--ui-accent);
}

// Only the opacity of the accent varies, so the glow stays one color on the surface
.ui-card--highlight {
  background:
    radial-gradient(120% 90% at 50% 0%, color-mix(in srgb, var(--ui-accent) 14%, transparent), transparent 62%),
    var(--ui-surface);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ui-accent) 24%, transparent);
}

.ui-card--link {
  cursor: pointer;
}

.ui-card__body {
  padding: var(--ui-space-4);
}

.ui-card--accent .ui-card__body,
.ui-card--accent .ui-card__footer {
  padding-left: var(--ui-space-5);
}

.ui-card__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--ui-space-3);
}

.ui-card__title {
  margin: 0;
  font-size: var(--ui-font-17);
  font-weight: var(--ui-weight-regular);
  line-height: 1.3;
  letter-spacing: normal;
}

.ui-card__meta {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-1);
  margin-top: var(--ui-space-1);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-13);
}

.ui-card__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-3);
  min-height: var(--ui-touch-min);
  padding: 0 var(--ui-space-4);
  border-top: 1px solid var(--ui-line);
  font-size: var(--ui-font-14);
}
</style>
