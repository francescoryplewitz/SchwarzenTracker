<template>
  <div class="actions-section">
    <div class="ui-eyebrow actions-section__caption">
      Aktionen
    </div>
    <div class="actions-section__card actions-section__stack">
      <ui-action-button
        label="Training starten"
        :icon="icons.action.play"
        block
        @click="lastEvent = 'Training starten'"
      />
      <div class="actions-section__grid">
        <ui-action-button
          label="Abbrechen"
          tone="secondary"
        />
        <ui-action-button
          label="Löschen"
          tone="negative"
          :icon="icons.action.delete"
        />
        <ui-action-button
          label="Speichert …"
          loading
        />
        <ui-action-button
          label="Speichern"
          disable
        />
      </div>
      <ui-action-button
        label="Verlauf anzeigen"
        tone="link"
        block
      />
    </div>

    <div class="actions-section__card actions-section__icons">
      <div
        v-for="button in iconButtons"
        :key="button.variant + button.label"
        class="actions-section__icon"
      >
        <ui-icon-button
          :label="button.label"
          :icon="button.icon"
          :variant="button.variant"
          :count="button.count"
          :tone="button.tone"
        />
        <span>{{ button.caption }}</span>
      </div>
    </div>

    <actions-hero-card
      class="actions-section__hero"
      @select="lastEvent = `Menü: ${$event}`"
    />
    <div class="actions-section__event">
      Letztes Ereignis: {{ lastEvent }}
    </div>

    <div class="ui-eyebrow actions-section__caption">
      Badges &amp; Chips
    </div>
    <div class="actions-section__card actions-section__stack">
      <div class="actions-section__chips">
        <ui-status-badge
          v-for="badge in badges"
          :key="badge.tone"
          :label="badge.label"
          :tone="badge.tone"
        />
      </div>
      <div>
        <div class="actions-section__sub">
          Aktiver Filter
        </div>
        <div class="actions-section__chips">
          <ui-filter-chip
            v-for="(filter, index) in filters"
            :key="filter"
            :label="filter"
            remove-label="Filter entfernen"
            @remove="filters.splice(index, 1)"
          />
        </div>
      </div>
      <div>
        <div class="actions-section__sub">
          Trainingsziel
        </div>
        <div class="actions-section__chips">
          <ui-choice-chip
            v-for="goal in goals"
            :key="goal.label"
            v-model:selected="goal.selected"
            :label="goal.label"
          />
        </div>
      </div>
    </div>

    <div class="ui-eyebrow actions-section__caption">
      Hinweise
    </div>
    <div class="actions-section__stack">
      <ui-notice-banner
        title="Neue Bestleistung möglich"
        description="Letztes Mal hast du 80 kg × 8 geschafft."
      />
      <ui-notice-banner
        title="Offline"
        description="Deine Änderungen werden gespeichert, sobald du wieder online bist."
        tone="warning"
      />
      <ui-validation-summary
        title="Eingaben konnten nicht gespeichert werden"
        :messages="['Name der Variante fehlt.', 'Gewicht muss zwischen 0 und 500 kg liegen.']"
      />
    </div>

    <div class="ui-eyebrow actions-section__caption">
      Leerer Zustand
    </div>
    <ui-empty-state
      title="Noch keine Übungen"
      description="Füge deine erste Übung hinzu, um diesen Plan zu füllen."
      :icon="icons.tracker.workout"
    >
      <template #action>
        <ui-action-button
          label="Übung hinzufügen"
          :icon="icons.action.add"
        />
      </template>
    </ui-empty-state>
  </div>
</template>

<script>
import { defineComponent, reactive, ref } from 'vue'
import { icons } from '../../src/constants/icons.js'
import {
  UiActionButton,
  UiChoiceChip,
  UiEmptyState,
  UiFilterChip,
  UiIconButton,
  UiNoticeBanner,
  UiStatusBadge,
  UiValidationSummary
} from '../../src/components/actions/index.js'
import ActionsHeroCard from '../actions/actionsHeroCard.vue'

const iconButtons = [
  { label: 'Bearbeiten', caption: 'Einfach', icon: icons.action.edit, variant: 'plain' },
  { label: 'Hinzufügen', caption: 'Getönt', icon: icons.action.add, variant: 'tint' },
  { label: 'Timer', caption: 'Kontur', icon: icons.data.duration, variant: 'outline' },
  { label: 'Filter', caption: 'Zähler', icon: icons.form.filter, variant: 'plain', count: 2 },
  { label: 'Feedback: Sauber', caption: 'Positiv', icon: icons.tracker.feedbackClean, variant: 'plain', tone: 'positive' },
  { label: 'Feedback: Problematisch', caption: 'Warnung', icon: icons.tracker.feedbackIssue, variant: 'plain', tone: 'warning' }
]

const badges = [
  { label: 'Abgeschlossen', tone: 'positive' },
  { label: 'Pausiert', tone: 'warning' },
  { label: 'Abgebrochen', tone: 'negative' },
  { label: 'Geplant', tone: 'info' },
  { label: 'Entwurf', tone: 'neutral' }
]

export default defineComponent({
  name: 'ActionsSection',
  title: 'Aktionen & Rückmeldung',
  components: {
    ActionsHeroCard,
    UiActionButton,
    UiChoiceChip,
    UiEmptyState,
    UiFilterChip,
    UiIconButton,
    UiNoticeBanner,
    UiStatusBadge,
    UiValidationSummary
  },
  setup () {
    const lastEvent = ref('–')
    const filters = reactive(['Muskelgruppe: Brust', 'Gerät: Langhantel'])
    const goals = reactive([
      { label: 'Kraft', selected: true },
      { label: 'Hypertrophie', selected: false },
      { label: 'Ausdauer', selected: false },
      { label: 'Mobilität', selected: false }
    ])

    return { icons, iconButtons, badges, lastEvent, filters, goals }
  }
})
</script>

<style lang="scss">
.actions-section__caption {
  margin: 18px 4px var(--ui-space-2);
}

.actions-section__card {
  padding: var(--ui-space-4);
  border-radius: var(--ui-radius-card);
  background: var(--ui-surface);
  box-shadow: inset 0 0 0 1px var(--ui-line);
}

.actions-section__stack {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-3);
}

.actions-section__grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.actions-section__icons {
  display: flex;
  justify-content: space-around;
  margin-top: var(--ui-space-3);
}

.actions-section__icon {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--ui-space-1);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-12);
}

.actions-section__hero {
  margin-top: var(--ui-space-3);
}

.actions-section__event {
  margin: var(--ui-space-2) 4px 0;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-12);
}

.actions-section__chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ui-space-2);
}

.actions-section__sub {
  margin-bottom: var(--ui-space-2);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-13);
}
</style>
