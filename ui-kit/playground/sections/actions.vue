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
        label="Trotzdem beenden"
        tone="warning"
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
      <ui-inline-group>
        <ui-status-badge
          v-for="badge in badges"
          :key="badge.tone"
          :label="badge.label"
          :tone="badge.tone"
        />
      </ui-inline-group>
      <ui-inline-group
        class="ui-mt-small"
        caption="Trainingsziel"
      >
        <ui-choice-chip
          v-for="goal in goals"
          :key="goal.label"
          v-model:selected="goal.selected"
          :label="goal.label"
        />
      </ui-inline-group>
    </div>

    <div class="ui-eyebrow actions-section__caption">
      Fortschritt &amp; Icon
    </div>
    <div class="actions-section__card">
      <div class="actions-section__progress">
        <ui-icon :name="icons.tracker.workout" />
        7/12 Sätze
      </div>
      <ui-progress-bar
        class="ui-mt-small"
        :value="7"
        :max="12"
        label="Sätze"
      />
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
  UiIcon,
  UiIconButton,
  UiNoticeBanner,
  UiProgressBar,
  UiStatusBadge
} from '../../src/components/actions/index.js'
import { UiInlineGroup } from '../../src/components/surfaces/index.js'
import ActionsHeroCard from '../actions/actionsHeroCard.vue'

const iconButtons = [
  { label: 'Bearbeiten', caption: 'Rahmen', icon: icons.action.edit, variant: 'outline' },
  { label: 'Starten', caption: 'Mint', icon: icons.action.play, variant: 'tint' },
  { label: 'Filter', caption: 'Zähler', icon: icons.form.filter, variant: 'outline', count: 2 },
  { label: 'Feedback: Sauber', caption: 'Sauber', icon: icons.tracker.feedbackClean, tone: 'positive' },
  { label: 'Feedback: Problematisch', caption: 'Unsauber', icon: icons.tracker.feedbackIssue, tone: 'warning' },
  { label: 'Abgebrochen', caption: 'Abgebrochen', icon: icons.status.negative, tone: 'negative' }
]

const badges = [
  { label: 'Abgeschlossen', tone: 'positive' },
  { label: 'Pausiert', tone: 'warning' },
  { label: 'Abgebrochen', tone: 'negative' },
  { label: 'Tag A', tone: 'info' },
  { label: 'Neu', tone: 'accent' }
]

export default defineComponent({
  name: 'ActionsSection',
  title: 'Aktionen & Rückmeldung',
  components: {
    ActionsHeroCard,
    UiActionButton,
    UiChoiceChip,
    UiEmptyState,
    UiIcon,
    UiIconButton,
    UiInlineGroup,
    UiNoticeBanner,
    UiProgressBar,
    UiStatusBadge
  },
  setup () {
    const lastEvent = ref('–')
    const goals = reactive([
      { label: 'Kraft', selected: true },
      { label: 'Hypertrophie', selected: false },
      { label: 'Ausdauer', selected: false },
      { label: 'Mobilität', selected: false }
    ])

    return { icons, iconButtons, badges, lastEvent, goals }
  }
})
</script>

<style lang="scss">
.actions-section__caption {
  margin: var(--ui-space-large) var(--ui-space-small) var(--ui-space-small);
}

.actions-section__card {
  padding: var(--ui-space-large);
  border-radius: var(--ui-radius);
  background: var(--ui-surface);
  box-shadow: inset 0 0 0 1px var(--ui-line);
}

.actions-section__stack {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-small);
}

.actions-section__grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--ui-space-small);
}

.actions-section__icons {
  display: flex;
  justify-content: space-around;
  margin-top: var(--ui-space-small);
}

.actions-section__icon {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--ui-space-small);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
}

.actions-section__hero {
  margin-top: var(--ui-space-small);
}

.actions-section__event {
  margin: var(--ui-space-small) var(--ui-space-small) 0;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
}

.actions-section__progress {
  display: flex;
  align-items: center;
  gap: var(--ui-space-small);
  color: var(--ui-text-muted);
}
</style>
