<template>
  <header
    class="ui-page-header"
    :data-test="testId"
  >
    <div
      v-if="eyebrow"
      class="ui-eyebrow ui-page-header__eyebrow"
      :data-test="`${testId}-eyebrow`"
    >
      {{ eyebrow }}
    </div>
    <!-- One row: start (e.g. back without nav capsule), large title, search, actions at the end -->
    <div class="ui-page-header__row">
      <div
        v-if="$slots.start"
        class="ui-page-header__start"
        :data-test="`${testId}-start`"
      >
        <slot name="start" />
      </div>
      <h1
        class="ui-page-header__title"
        :data-test="`${testId}-title`"
      >
        {{ title }}
      </h1>
      <div
        v-if="$slots.search"
        class="ui-page-header__search"
        :data-test="`${testId}-search`"
      >
        <slot name="search" />
      </div>
      <div
        v-if="$slots.end"
        class="ui-page-header__end"
        :data-test="`${testId}-end`"
      >
        <slot name="end" />
      </div>
    </div>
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

.ui-page-header__row {
  display: flex;
  align-items: center;
  gap: var(--ui-space-small);
  min-height: var(--ui-touch-min);
}

.ui-page-header__start,
.ui-page-header__end {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--ui-space-small);
}

.ui-page-header__end {
  margin-left: auto;
}

// Takes the room between title and actions
.ui-page-header__search {
  flex: 1;
  min-width: 0;
  margin-left: var(--ui-space-small);
}

.ui-page-header__eyebrow {
  margin-bottom: var(--ui-space-small);
  color: var(--ui-text-muted);
}

.ui-page-header__title {
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
  font-size: var(--ui-font-title);
  font-weight: var(--ui-weight-regular);
  line-height: 34px;
}

.ui-page-header__badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-small);
  margin-top: var(--ui-space-small);
}

.ui-page-header__subtitle {
  margin: 0 0 0;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
}
</style>
