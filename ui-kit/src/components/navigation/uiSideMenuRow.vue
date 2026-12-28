<template>
  <component
    :is="item.to ? 'router-link' : 'button'"
    :to="item.to"
    :type="item.to ? undefined : 'button'"
    :disabled="item.disable"
    class="ui-side-menu-row"
    :class="{ 'ui-side-menu-row--muted': !item.icon }"
    :data-test="testId"
  >
    <span class="ui-side-menu-row__icon">
      <q-icon
        v-if="item.icon"
        :name="item.icon"
      />
    </span>
    <span
      class="ui-side-menu-row__label"
      :data-test="`${testId}-label`"
    >{{ item.label }}</span>
    <span
      v-if="item.count"
      class="ui-side-menu-row__count ui-num"
      :data-test="`${testId}-count`"
    >
      {{ item.count }}
    </span>
  </component>
</template>

<script>
import { defineComponent } from 'vue'

// Internal row of UiSideMenu
export default defineComponent({
  name: 'UiSideMenuRow',

  props: {
    item: { type: Object, required: true },
    testId: { type: String, required: true }
  }
})
</script>

<style lang="scss">
.ui-side-menu-row {
  display: flex;
  align-items: center;
  gap: var(--ui-space-large);
  min-height: var(--ui-row-height);
  border: 0;
  background: transparent;
  color: var(--ui-text);
  font: inherit;
  text-align: left;
  text-decoration: none;
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
    cursor: default;
  }

  &:focus-visible {
    outline: 2px solid var(--ui-accent);
    outline-offset: -2px;
  }
}

.ui-side-menu-row--muted {
  color: var(--ui-text-muted);
}

.ui-side-menu-row__icon {
  flex: none;
  width: 22px;
  font-size: 22px;
  line-height: 1;
}

.ui-side-menu-row__label {
  flex: 1;
  min-width: 0;
  line-height: 1.25;
  overflow-wrap: break-word;
}

.ui-side-menu-row__count {
  display: grid;
  flex: none;
  place-items: center;
  min-width: 22px;
  height: 22px;
  box-sizing: border-box;
  padding: 0 var(--ui-space-small);
  border-radius: var(--ui-radius-round);
  background: var(--ui-primary-bg);
  color: var(--ui-primary-on);
  font-size: var(--ui-font-label);
  font-weight: var(--ui-weight-medium);
}
</style>
