<template>
  <q-dialog
    :model-value="modelValue"
    position="left"
    class="ui-side-menu-dialog"
    @update:model-value="$emit('update:modelValue', $event)"
    @before-show="offset = 0"
  >
    <!-- Quasar enables pointer events only for a div as direct child of the dialog -->
    <div
      class="ui-side-menu ui-glass--liquid"
      :class="{ 'ui-side-menu--dragging': dragging === true }"
      :style="dragStyle"
      :data-test="testId"
      @touchstart="startDrag"
      @touchmove="moveDrag"
      @touchend="endDrag"
      @touchcancel="cancelDrag"
    >
      <header class="ui-side-menu__header">
        <h2
          class="ui-side-menu__title"
          :data-test="`${testId}-title`"
        >
          {{ title }}
        </h2>
        <ui-icon-button
          class="ui-side-menu__close"
          :label="closeLabel"
          :icon="icons.action.close"
          :data-test="`${testId}-close`"
          @click="$emit('update:modelValue', false)"
        />
      </header>
      <div class="ui-side-menu__body">
        <slot name="header" />
        <nav :aria-label="title">
          <ui-list-group>
            <ui-list-row
              v-for="item in items"
              :key="item.value"
              :label="item.label"
              :icon="item.icon"
              :to="item.to"
              :test-id="`${testId}-${item.value}`"
              @click="select(item.value)"
            >
              <template
                v-if="item.count"
                #end
              >
                <q-badge
                  rounded
                  class="ui-side-menu__count ui-num"
                  :data-test="`${testId}-${item.value}-count`"
                >
                  {{ item.count }}
                </q-badge>
              </template>
            </ui-list-row>
          </ui-list-group>
        </nav>
      </div>
      <footer
        v-if="$slots.footer"
        class="ui-side-menu__footer"
        :data-test="`${testId}-footer`"
      >
        <slot name="footer" />
      </footer>
    </div>
  </q-dialog>
</template>

<script>
import { defineComponent } from 'vue'
import { icons } from '../../constants/icons.js'
import { useSwipeToClose } from '../../composables/useSwipeToClose.js'
import UiIconButton from '../actions/uiIconButton.vue'
import UiListGroup from '../surfaces/uiListGroup.vue'
import UiListRow from '../surfaces/uiListRow.vue'

export default defineComponent({
  name: 'UiSideMenu',

  components: { UiIconButton, UiListGroup, UiListRow },

  props: {
    modelValue: { type: Boolean, default: false },
    title: { type: String, required: true },
    closeLabel: { type: String, required: true },
    items: { type: Array, required: true },
    testId: { type: String, default: 'ui-side-menu' }
  },

  emits: ['update:modelValue', 'select'],

  setup (props, { emit }) {
    const select = (value) => {
      emit('select', value)
      emit('update:modelValue', false)
    }

    // The parent may keep the panel open, then it springs back
    const swipe = useSwipeToClose({
      direction: 'left',
      close: () => emit('update:modelValue', false),
      isOpen: () => props.modelValue
    })

    return { icons, select, ...swipe }
  }
})
</script>

<style lang="scss">
// The dialog root and inner wrapper are rendered by Quasar, so the panel is styled unscoped
.ui-side-menu-dialog .q-dialog__backdrop {
  background: var(--ui-scrim);
}

.ui-side-menu-dialog .q-dialog__inner.q-dialog__inner--left {
  align-items: stretch;
  padding: 0;
}

.ui-side-menu-dialog .q-dialog__inner > .ui-side-menu {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: min(320px, calc(100vw - 56px));
  height: 100%;
  max-height: none;
  padding:
    calc(var(--ui-space-3) + env(safe-area-inset-top))
    var(--ui-space-3)
    calc(var(--ui-space-4) + env(safe-area-inset-bottom))
    calc(var(--ui-space-3) + env(safe-area-inset-left));
  overflow: hidden;
  border-radius: 0 var(--ui-radius-panel) var(--ui-radius-panel) 0;
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  // Springs back after a short swipe
  transition: transform 0.2s ease;
}

// Follows the finger without delay while swiped
.ui-side-menu-dialog .q-dialog__inner > .ui-side-menu--dragging {
  transition: none;
}

.ui-side-menu__header {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--ui-space-3);
  padding: 0 0 var(--ui-space-3) var(--ui-space-2);
}

.ui-side-menu__title {
  flex: 1;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  font-size: var(--ui-font-20);
  font-weight: var(--ui-weight-regular);
  line-height: 1.25;
  letter-spacing: normal;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.q-btn.ui-side-menu__close {
  background: color-mix(in srgb, var(--ui-text-muted) 14%, transparent);
}

.ui-side-menu__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--ui-space-4);
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}

// Same counter as UiIconButton count
.ui-side-menu__count.q-badge {
  min-width: 20px;
  height: 20px;
  justify-content: center;
  padding: 0 6px;
  background: var(--ui-primary-bg);
  color: var(--ui-primary-on);
  font-size: var(--ui-font-12);
}

.ui-side-menu__footer {
  flex: none;
  padding-top: var(--ui-space-3);
}
</style>
