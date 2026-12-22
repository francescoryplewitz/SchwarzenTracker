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
      :class="{ 'ui-group': !cards, 'ui-sortable-list__rows--cards': cards, 'ui-sortable-list__rows--dragging': drag }"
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
        :class="{
          'ui-group': cards,
          'ui-sortable-list__item--muted': cards && item.muted,
          'ui-sortable-list__item--lifted': drag?.from === index,
          'ui-sortable-list__item--expanded': isExpanded(item),
          'ui-sortable-list__item--removable': removable
        }"
        :style="itemStyle(index)"
        :data-test="`${testId}-item-${item.id}`"
        @pointerdown="startSwipe($event, index)"
      >
        <div
          v-if="swipe?.index === index"
          class="ui-sortable-list__remove"
          :class="{ 'ui-sortable-list__remove--armed': swipe.offset <= -SWIPE_DISTANCE }"
          :style="{ width: `${-swipe.offset}px` }"
          :data-test="`${testId}-remove`"
        >
          <q-icon :name="icons.action.delete" />
        </div>
        <div class="ui-sortable-list__content">
          <slot
            :item="item"
            :index="index"
          />
        </div>
        <button
          v-if="!locked"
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
        <div
          v-if="isExpanded(item)"
          class="ui-sortable-list__expanded"
          :data-test="`${testId}-expanded-${item.id}`"
        >
          <slot
            name="expanded"
            :item="item"
            :index="index"
          />
        </div>
      </div>
    </div>
  </section>
</template>

<script>
import { computed, defineComponent, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { icons } from '../../constants/icons.js'

// Finger travel to the left that removes an entry on release, and the travel from which it is no tap any more
const SWIPE_DISTANCE = 96
const SWIPE_SLOP = 8

// Reorders rows by dragging their handle (touch and mouse through pointer events) or with the
// arrow keys on the focused handle. The list does not change `items`; after every drop it emits
// the new id order plus the moved row ({ id, index } with its new index) and the caller reorders its data.
// The entry named by `expandedId` shows the `expanded` slot under its row; it collapses only while
// its own row is lifted and stays expanded while another row is dragged.
// With `removable` an entry follows the finger to the left and reveals a delete symbol; released past
// SWIPE_DISTANCE the list emits `remove` with its id (the caller removes it and offers the same as an action,
// the swipe is a shortcut). Scrolling the page stays possible on the entries.
// With `cards` every entry is its own surface with a gap instead of rows on one surface; the expanded
// card has a stronger edge and an item with `muted: true` (e.g. a finished one) loses its fill.
export default defineComponent({
  name: 'UiSortableList',

  props: {
    // Every item needs a unique `id`
    items: { type: Array, required: true },
    // Accessible name of each handle, e.g. "Ziehen zum Sortieren"
    handleLabel: { type: String, required: true },
    caption: { type: String, default: undefined },
    // One card per entry with a gap between them instead of one surface with hairlines
    cards: { type: Boolean, default: false },
    // Id of the item that shows the `expanded` slot under its row, null for none
    expandedId: { type: [String, Number], default: null },
    // Entries can be swiped to the left to remove them
    removable: { type: Boolean, default: false },
    // Fixed order without handles, e.g. a read-only list with the same entries
    locked: { type: Boolean, default: false },
    testId: { type: String, default: 'ui-sortable-list' }
  },

  emits: ['reorder', 'remove'],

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

    const isExpanded = item => item.id === props.expandedId && item !== props.items[drag.value?.from]

    const measureRows = () => {
      const listTop = rows.value.getBoundingClientRect().top
      return Array.from(rows.value.querySelectorAll('.ui-sortable-list__item'), (element) => {
        const rect = element.getBoundingClientRect()
        return { top: rect.top - listTop, height: rect.height }
      })
    }

    // The expanded entry collapses once its own row is lifted (its head stays under the finger): the rows
    // below it moved up, so measure again. Another row leaves it expanded, so nothing moves under the finger
    const settleCollapsedRow = async (lifted) => {
      await nextTick()
      if (drag.value === lifted) {
        lifted.rects = measureRows()
        lifted.target = targetIndex(lifted)
      }
    }

    // Only the primary button lifts a row, and only one row at a time
    const startDrag = (event, index) => {
      if (drag.value || event.button !== 0) {
        return
      }
      drag.value = { pointerId: event.pointerId, from: index, target: index, startY: event.clientY, offset: 0, rects: measureRows() }
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onDrop)
      window.addEventListener('pointercancel', onCancel)
      if (props.items[index].id === props.expandedId) {
        settleCollapsedRow(drag.value)
      }
    }

    // { pointerId, index, startX, offset, moved } while an entry is swiped to the left; `moved` once it left its place
    const swipe = ref(null)
    // Lifting the finger from a swiped entry is no tap on what is in it
    let swiped = false

    const onSwipeMove = (event) => {
      if (event.pointerId === swipe.value.pointerId) {
        swipe.value.offset = Math.min(0, event.clientX - swipe.value.startX)
        swipe.value.moved = swipe.value.moved || swipe.value.offset < -SWIPE_SLOP
      }
    }

    // pointercancel: the page scrolls instead
    const endSwipe = (event) => {
      if (event.pointerId !== swipe.value.pointerId) {
        return
      }
      const { index, offset, moved } = swipe.value
      swiped = moved
      stopSwipe()
      if (event.type === 'pointerup' && offset <= -SWIPE_DISTANCE) {
        emit('remove', props.items[index].id)
      }
    }

    const stopSwipe = () => {
      window.removeEventListener('pointermove', onSwipeMove)
      window.removeEventListener('pointerup', endSwipe)
      window.removeEventListener('pointercancel', endSwipe)
      swipe.value = null
    }

    // The handle lifts the row instead (its pointerdown ran first)
    const startSwipe = (event, index) => {
      swiped = false
      if (!props.removable || drag.value || swipe.value || event.button !== 0) {
        return
      }
      swipe.value = { pointerId: event.pointerId, index, startX: event.clientX, offset: 0, moved: false }
      window.addEventListener('pointermove', onSwipeMove)
      window.addEventListener('pointerup', endSwipe)
      window.addEventListener('pointercancel', endSwipe)
    }

    const skipSwipeClick = (event) => {
      if (swiped) {
        swiped = false
        event.stopPropagation()
      }
    }

    // Before the click handlers of the entries
    onMounted(() => rows.value.addEventListener('click', skipSwipeClick, true))

    onBeforeUnmount(() => {
      stopListening()
      stopSwipe()
    })

    // Distance between two rows, 0 on the one surface
    const gapOf = rects => (rects.length > 1 ? rects[1].top - rects[0].top - rects[0].height : 0)

    // Rows between the origin and the target make room for the lifted row
    const itemStyle = (index) => {
      if (swipe.value?.index === index) {
        return { transform: `translateX(${swipe.value.offset}px)` }
      }
      if (!drag.value) {
        return undefined
      }
      const { from, target, offset, rects } = drag.value
      if (index === from) {
        return { transform: `translateY(${offset}px)` }
      }
      const height = rects[from].height + gapOf(rects)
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

    return { icons, SWIPE_DISTANCE, drag, swipe, move, startDrag, startSwipe, isExpanded, itemStyle, placeholderStyle }
  }
})
</script>

<style lang="scss">
.ui-sortable-list__caption {
  margin: 0 var(--ui-space-small) var(--ui-space-small);
  color: var(--ui-text-muted);
}

// No overflow clipping, so the lifted row may stand out with its shadow
.ui-sortable-list__rows {
  position: relative;
  border-radius: var(--ui-radius-large);
}

.ui-sortable-list__rows--cards {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-small);

  .ui-sortable-list__item::before {
    display: none;
  }

  .ui-sortable-list__item--expanded {
    box-shadow: inset 0 0 0 1px var(--ui-line-strong);
  }

  .ui-sortable-list__item--muted {
    background: transparent;
  }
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
  padding-right: var(--ui-space-small);
  border-radius: var(--ui-radius-large);
}

// Hairline between rows, inset after the number or icon of a UiListRow
.ui-sortable-list__item + .ui-sortable-list__item::before {
  content: '';
  position: absolute;
  top: 0;
  right: 0;
  left: calc(2 * var(--ui-space-large) + 24px);
  height: 0.5px;
  background: var(--ui-divider);
}

// Sideways the finger swipes the entry, up and down it scrolls the page
.ui-sortable-list__item--removable {
  touch-action: pan-y;
}

// Fills the place the swiped entry leaves on its right
.ui-sortable-list__remove {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 100%;
  display: grid;
  place-items: center;
  overflow: hidden;
  color: var(--ui-negative);
  font-size: 22px;
}

.ui-sortable-list__remove--armed {
  border-radius: var(--ui-radius-large);
  background: var(--ui-negative-soft);
}

// The expanded part takes its own line under the row, across the full width of the entry
.ui-sortable-list__item--expanded {
  flex-wrap: wrap;

  // Leaves room only for the handle, so the expanded part also wraps in a locked list
  .ui-sortable-list__content {
    flex-basis: calc(100% - var(--ui-touch-min));
  }
}

.ui-sortable-list__expanded {
  flex: none;
  width: calc(100% + var(--ui-space-small));
  margin-right: calc(-1 * var(--ui-space-small));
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
  margin: 0 calc(-1 * var(--ui-space-small));
  padding-left: var(--ui-space-small);
  padding-right: calc(2 * var(--ui-space-small));
  background: var(--ui-surface);
  box-shadow:
    0 0 0 1.5px var(--ui-accent),
    var(--ui-glass-shadow);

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
  border-radius: var(--ui-radius);
  background: color-mix(in srgb, var(--ui-accent) 6%, transparent);
}
</style>
