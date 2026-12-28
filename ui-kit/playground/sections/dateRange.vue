<template>
  <div>
    <ui-action-menu
      label="Zeitraum"
      :trigger-label="choice === 'custom' ? `${formatDate(range.from)} – ${formatDate(range.to)}` : '3 Monate'"
      :actions="actions"
      :selected="choice"
      test-id="date-range-menu"
      @select="select"
    />
    <ui-date-range-sheet
      v-model="open"
      :from="range.from"
      :to="range.to"
      min="2026-01-05"
      max="2026-12-28"
      :marked-dates="['2026-12-02', '2026-12-04', '2026-12-07', '2026-12-28']"
      title="Eigener Zeitraum"
      from-label="Von"
      to-label="Bis"
      done-label="Fertig"
      close-label="Schließen"
      previous-label="Voriger Monat"
      next-label="Nächster Monat"
      @select="apply"
    />
  </div>
</template>

<script>
import { defineComponent, ref } from 'vue'
import { UiActionMenu, UiDateRangeSheet, icons, useUiFormat } from '../../src/index.js'

const actions = [
  { key: 'quarter', label: 'Letztes Quartal' },
  { key: 'custom', label: 'Eigener Zeitraum', icon: icons.form.date }
]

export default defineComponent({
  name: 'DateRangeSection',
  title: 'Zeitraum',
  components: { UiActionMenu, UiDateRangeSheet },
  setup () {
    const { formatDate } = useUiFormat()
    const choice = ref('quarter')
    const open = ref(false)
    const range = ref({ from: '2026-09-29', to: '2026-12-28' })

    const select = (key) => {
      if (key === 'custom') {
        open.value = true
        return
      }
      choice.value = key
    }

    const apply = (next) => {
      range.value = next
      choice.value = 'custom'
    }

    return { formatDate, choice, open, range, actions, select, apply }
  }
})
</script>
