<template>
  <header
    class="ui-page-header"
    :data-test="testId"
  >
    <div
      v-if="$slots.start || $slots.end"
      class="ui-page-header__bar"
    >
      <div
        class="ui-page-header__start"
        :data-test="`${testId}-start`"
      >
        <slot name="start" />
      </div>
      <div
        class="ui-page-header__end"
        :data-test="`${testId}-end`"
      >
        <slot name="end" />
      </div>
    </div>
    <div
      v-if="eyebrow"
      class="ui-eyebrow ui-page-header__eyebrow"
      :data-test="`${testId}-eyebrow`"
    >
      {{ eyebrow }}
    </div>
    <h1
      class="ui-page-header__title"
      :data-test="`${testId}-title`"
    >
      {{ title }}
    </h1>
    <div
      v-if="$slots.badges"
      class="ui-page-header__badges"
      :data-test="`${testId}-badges`"
    >
      <slot name="badges" />
    </div>
    <p
      v-if="subtitle"
      class="ui-page-header__subtitle"
      :data-test="`${testId}-subtitle`"
    >
      {{ subtitle }}
    </p>
  </header>
</template>

<script>
import { defineComponent } from 'vue'

export default defineComponent({
  name: 'UiPageHeader',

  props: {
    title: { type: String, required: true },
    subtitle: { type: String, default: undefined },
    eyebrow: { type: String, default: undefined },
    testId: { type: String, default: 'ui-page-header' }
  }
})
</script>

<style lang="scss">
.ui-page-header {
  color: var(--ui-text);
  font-family: var(--ui-font-family);
}

.ui-page-header__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: var(--ui-touch-min);
  margin-bottom: var(--ui-space-3);
}

.ui-page-header__start,
.ui-page-header__end {
  display: flex;
  align-items: center;
  gap: var(--ui-space-2);
}

.ui-page-header__eyebrow {
  margin-bottom: var(--ui-space-1);
  color: var(--ui-text-muted);
}

.ui-page-header__title {
  margin: 0;
  font-size: var(--ui-font-28);
  font-weight: var(--ui-weight-light);
  line-height: 34px;
  letter-spacing: -0.01em;
}

.ui-page-header__badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-2);
  margin-top: var(--ui-space-1);
}

.ui-page-header__subtitle {
  margin: 2px 0 0;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-13);
}
</style>
