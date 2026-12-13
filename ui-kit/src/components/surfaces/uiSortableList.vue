<template>
  <section
    class="ui-sortable-list"
    :data-test="testId"
  >
    <div
      v-if="caption"
      class="ui-eyebrow ui-sortable-list__caption"
      :data-test="`${testId}-caption`"
    >
      {{ caption }}
    </div>
    <div
      ref="rows"
      class="ui-sortable-list__rows"
      :class="{ 'ui-sortable-list__rows--dragging': drag }"
    >
      <div
        v-if="drag"
        class="ui-sortable-list__placeholder"
        :style="placeholderStyle"
        :data-test="`${testId}-placeholder`"
      />
      <div
        v-for="(item, index) in items"
        :key="item.id"
        class="ui-sortable-list__item"
        :class="{ 'ui-sortable-list__item--lifted': drag?.from === index }"
        :style="itemStyle(index)"
        :data-test="`${testId}-item-${item.id}`"
      >
        <div class="ui-sortable-list__content">
          <slot
            :item="item"
            :index="index"
          />
        </div>
        <button
          type="button"
          class="ui-sortable-list__handle"
          :aria-label="handleLabel"
          :data-test="`${testId}-handle-${item.id}`"
          @pointerdown.prevent="startDrag($event, index)"
          @keydown.up.prevent="move(index, index - 1)"
          @keydown.down.prevent="move(index, index + 1)"
        >
          <q-icon :name="icons.action.reorder" />
        </button>
      </div>
    </div>
  </section>
</template>

<script>
import { computed, defineComponent, onBeforeUnmount, ref, useTemplateRef } from 'vue'
import { icons } from '../../constants/icons.js'

// Reorders rows by dragging their handle (touch and mouse through pointer events) or with the
// arrow keys on the focused handle. The list does not change `items`; after every drop it emits
// the new id order plus the moved row ({ id, index } with its new index) and the caller reorders its data.
export default defineComponent({
  name: 'UiSortableList',

  props: {
    // Every item needs a unique `id`
    items: { type: Array, required: true },
    // Accessible name of each handle, e.g. "Ziehen zum Sortieren"
    handleLabel: { type: String, required: true },
    caption: { type: String, default: undefined },
    testId: { type: String, default: 'ui-sortable-list' }
  },

  emits: ['reorder'],

  setup (props, { emit }) {
    const rows = useTemplateRef('rows')
    // { pointerId, from, target, startY, offset, rects } while a row is lifted, rects relative to the list
    const drag = ref(null)

    const emitOrder = (from, to) => {
      const ids = props.items.map(item => item.id)
      const [id] = ids.splice(from, 1)
      ids.splice(to, 0, id)
      emit('reorder', ids, { id, index: to })
    }

    const move = (from, to) => {
      if (to >= 0 && to < props.items.length) {
        emitOrder(from, to)
      }
    }

    // The lifted row lands where its center passes the middle of the other rows
    const targetIndex = ({ from, offset, rects }) => {
      const center = rects[from].top + rects[from].height / 2 + offset
      return rects.filter((rect, index) => index !== from && rect.top + rect.height / 2 < center).length
    }

    // Only the pointer that lifted the row moves, drops or cancels it
    const isDragPointer = event => event.pointerId === drag.value.pointerId

    const onMove = (event) => {
      if (!isDragPointer(event)) {
        return
      }
      drag.value.offset = event.clientY - drag.value.startY
      drag.value.target = targetIndex(drag.value)
    }

    const stopListening = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onDrop)
      window.removeEventListener('pointercancel', onCancel)
    }

    const endDrag = () => {
      stopListening()
      drag.value = null
    }

    const onCancel = (event) => {
      if (isDragPointer(event)) {
        endDrag()
      }
    }

    const onDrop = (event) => {
      if (!isDragPointer(event)) {
        return
      }
      const { from, target } = drag.value
      endDrag()
      if (target !== from) {
        emitOrder(from, target)
      }
    }

    // Only the primary button lifts a row, and only one row at a time
    const startDrag = (event, index) => {
      if (drag.value || event.button !== 0) {
        return
      }
      const listTop = rows.value.getBoundingClientRect().top
      const rects = Array.from(rows.value.querySelectorAll('.ui-sortable-list__item'), (element) => {
        const rect = element.getBoundingClientRect()
        return { top: rect.top - listTop, height: rect.height }
      })
      drag.value = { pointerId: event.pointerId, from: index, target: index, startY: event.clientY, offset: 0, rects }
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onDrop)
      window.addEventListener('pointercancel', onCancel)
    }

    onBeforeUnmount(stopListening)

    // Rows between the origin and the target make room for the lifted row
    const itemStyle = (index) => {
      if (!drag.value) {
        return undefined
      }
      const { from, target, offset, rects } = drag.value
      if (index === from) {
        return { transform: `translateY(${offset}px)` }
      }
      const height = rects[from].height
      if (index > from && index <= target) {
        return { transform: `translateY(${-height}px)` }
      }
      if (index < from && index >= target) {
        return { transform: `translateY(${height}px)` }
      }
      return undefined
    }

    // Dashed box inset into the gap the lifted row leaves at its target
    const placeholderStyle = computed(() => {
      const { from, target, rects } = drag.value
      const height = rects[from].height
      const top = target > from ? rects[target].top + rects[target].height - height : rects[target].top
      return { top: `${top + 6}px`, height: `${height - 12}px` }
    })

    return { icons, drag, move, startDrag, itemStyle, placeholderStyle }
  }
})
</script>

<style lang="scss">
.ui-sortable-list__caption {
  margin: 0 var(--ui-space-1) var(--ui-space-2);
  color: var(--ui-text-muted);
}

// No overflow clipping, so the lifted row may stand out with its glow
.ui-sortable-list__rows {
  position: relative;
  border-radius: var(--ui-radius-card);
  background: var(--ui-surface);
}

.ui-sortable-list__rows--dragging {
  user-select: none;

  .ui-sortable-list__item:not(.ui-sortable-list__item--lifted) {
    transition: transform 0.18s ease;
  }
}

.ui-sortable-list__item {
  position: relative;
  display: flex;
  align-items: center;
  min-height: var(--ui-row-height);
  padding-right: var(--ui-space-1);
  border-radius: var(--ui-radius-card);
  background: var(--ui-surface);
}

// Hairline between rows, inset after the number or icon square of a UiListRow
.ui-sortable-list__item + .ui-sortable-list__item::before {
  content: '';
  position: absolute;
  top: 0;
  right: 0;
  left: calc(var(--ui-space-4) + 32px + var(--ui-space-3));
  height: 1px;
  background: var(--ui-line);
}

.ui-sortable-list__content {
  flex: 1;
  min-width: 0;
}

.ui-sortable-list__handle {
  display: grid;
  flex: none;
  place-items: center;
  width: var(--ui-touch-min);
  height: var(--ui-touch-min);
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: none;
  color: var(--ui-text-muted);
  font-size: 22px;
  cursor: grab;
  // The finger drags the row instead of scrolling the page
  touch-action: none;

  &:focus-visible {
    outline: 2px solid var(--ui-accent);
    outline-offset: -2px;
  }
}

.ui-sortable-list__item--lifted {
  z-index: 2;
  margin: 0 -6px;
  padding-left: 6px;
  padding-right: calc(var(--ui-space-1) + 6px);
  background: var(--ui-surface-raised);
  box-shadow:
    0 0 0 1.5px var(--ui-accent),
    0 0 28px color-mix(in srgb, var(--ui-accent) 30%, transparent),
    0 22px 44px color-mix(in srgb, var(--ui-navy-900) 60%, transparent);

  &::before {
    display: none;
  }

  .ui-sortable-list__handle {
    background: color-mix(in srgb, var(--ui-text-muted) 22%, transparent);
    color: var(--ui-accent-text);
    cursor: grabbing;
  }
}

.ui-sortable-list__item--lifted + .ui-sortable-list__item::before {
  display: none;
}

.ui-sortable-list__placeholder {
  position: absolute;
  right: 10px;
  left: 10px;
  box-sizing: border-box;
  border: 1.5px dashed color-mix(in srgb, var(--ui-accent) 55%, transparent);
  border-radius: var(--ui-radius-button);
  background: color-mix(in srgb, var(--ui-accent) 6%, transparent);
}
</style>
