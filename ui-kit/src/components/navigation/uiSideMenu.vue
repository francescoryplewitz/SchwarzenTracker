<template>
  <div
    class="ui-side-menu"
    :data-test="testId"
  >
    <div
      v-if="$slots.backdrop"
      class="ui-side-menu__backdrop"
      aria-hidden="true"
      :data-test="`${testId}-backdrop`"
    >
      <slot name="backdrop" />
    </div>
    <slot name="header" />
    <nav
      v-if="items.length > 0"
      class="ui-side-menu__group ui-group"
      :aria-label="title"
    >
      <ui-side-menu-row
        v-for="item in items"
        :key="item.value"
        :item="item"
        :test-id="`${testId}-${item.value}`"
        @click="$emit('select', item.value)"
      />
    </nav>
    <div
      class="ui-side-menu__footer"
      :data-test="`${testId}-footer`"
    >
      <slot name="footer" />
      <div class="ui-side-menu__group ui-group">
        <slot name="setting" />
        <ui-side-menu-row
          v-for="item in actions"
          :key="item.value"
          :item="item"
          :test-id="`${testId}-${item.value}`"
          @click="$emit('select', item.value)"
        />
      </div>
    </div>
  </div>
</template>

<script>
import { defineComponent } from 'vue'
import UiSideMenuRow from './uiSideMenuRow.vue'

// Content of the menu slot of UiAppFrame, which owns opening, closing and the gestures. Header and items
// at the top, footer (notices) and the group of setting (UiInlineChoice) and actions at the bottom.
// backdrop (a pale image) fills the whole panel behind them
export default defineComponent({
  name: 'UiSideMenu',

  components: { UiSideMenuRow },

  props: {
    title: { type: String, required: true },
    // { value, label, icon?, to?, count?, disable? }; an entry without icon is muted, e.g. one that is rarely used
    items: { type: Array, default: () => [] },
    actions: { type: Array, default: () => [] },
    testId: { type: String, default: 'ui-side-menu' }
  },

  emits: ['select']
})
</script>

<style lang="scss">
.ui-side-menu {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-large);
  box-sizing: border-box;
  min-height: 100%;
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
}

.ui-side-menu__group {
  display: flex;
  flex-direction: column;
  overflow: hidden;

  > * {
    padding: 0 var(--ui-space-large);
  }

  > * + * {
    box-shadow: inset 0 0.5px 0 var(--ui-divider);
  }
}

// Up to the edges of the panel, whose padding it covers
.ui-side-menu__backdrop {
  position: absolute;
  inset: calc(-1 * var(--ui-space-large));
  z-index: -1;
  overflow: hidden;
  pointer-events: none;
}

// Text on a group stays calm in front of the image, also in the header slot
.ui-side-menu__backdrop ~ * .ui-group,
.ui-side-menu__backdrop ~ .ui-group {
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
}

.ui-side-menu__footer {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-large);
  margin-top: auto;
}
</style>
