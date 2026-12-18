<template>
  <component
    :is="to ? 'router-link' : 'div'"
    :to="to"
    class="ui-card ui-group"
    :class="{ 'ui-card--link': to }"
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
        <div
          v-if="$slots.badge"
          class="ui-card__badge"
        >
          <slot name="badge" />
        </div>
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
  border-radius: var(--ui-radius-large);
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  text-decoration: none;
}

.ui-card--link {
  cursor: pointer;
}

.ui-card__body {
  padding: var(--ui-space-large);
}

.ui-card__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--ui-space-small);
}

.ui-card__title {
  margin: 0;
  font-size: var(--ui-font-text);
  font-weight: var(--ui-weight-regular);
  line-height: 1.3;
}

.ui-card__badge {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--ui-space-small);
}

.ui-card__meta {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-small);
  margin-top: var(--ui-space-small);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
}

.ui-card__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-small);
  min-height: var(--ui-touch-min);
  padding: 0 var(--ui-space-large);
  border-top: 1px solid var(--ui-line);
  font-size: var(--ui-font-text);
}
</style>
