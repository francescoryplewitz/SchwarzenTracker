<template>
  <div class="surfaces-section">
    <ui-page-header
      title="Übungen"
      subtitle="128 Übungen · 2 Filter aktiv"
      eyebrow="Bibliothek"
    >
      <template #start>
        <ui-icon-button
          label="Menü"
          :icon="icons.navigation.menu"
          variant="glass"
        />
      </template>
      <template #end>
        <ui-icon-button
          label="Übung hinzufügen"
          :icon="icons.action.add"
          variant="glass"
        />
      </template>
    </ui-page-header>

    <div class="ui-eyebrow surfaces-section__caption">
      Zuletzt trainiert
    </div>
    <ui-card
      title="Push Day A"
      accent
    >
      <template #badge>
        <ui-status-badge
          label="Aktiv"
          tone="positive"
        />
      </template>
      <template #meta>
        <span>4 Übungen · ca. 45 min</span>
        <span>Brust, Schultern, Trizeps</span>
      </template>
      <template #footer>
        <span class="surfaces-section__muted">Zuletzt: Mo, 30. Nov.</span>
        <ui-action-button
          label="Plan öffnen"
          tone="link"
        />
      </template>
    </ui-card>

    <ui-list-group
      class="surfaces-section__group"
      caption="Brust & Trizeps"
    >
      <ui-list-row
        v-for="exercise in exercises"
        :key="exercise.label"
        :label="exercise.label"
        :icon="exercise.icon"
        :value="exercise.value"
        :chevron="exercise.chevron"
        :selected="exercise.label === selectedExercise"
        @click="selectedExercise = exercise.label"
      />
      <ui-list-row
        label="Übung hinzufügen"
        :icon="icons.action.add"
        tone="accent"
        chevron
        @click="lastEvent = 'Übung hinzufügen'"
      />
      <ui-list-row
        label="Übung löschen"
        :icon="icons.action.delete"
        tone="negative"
        @click="confirmOpen = true"
      />
    </ui-list-group>

    <ui-list-group
      class="surfaces-section__group"
      caption="Bibliothek"
    >
      <ui-list-row
        v-for="exercise in library"
        :key="exercise.label"
        :label="exercise.label"
        :description="exercise.description"
        @click="lastEvent = exercise.label"
      >
        <template
          v-if="exercise.own"
          #badge
        >
          <ui-status-badge
            label="Eigene"
            tone="info"
            :dot="false"
          />
        </template>
        <template #end>
          <ui-icon-button
            :label="exercise.favorite ? 'Favorit entfernen' : 'Als Favorit markieren'"
            :icon="exercise.favorite ? icons.action.favorite : icons.action.favoriteOutline"
            @click.stop="exercise.favorite = !exercise.favorite"
          />
        </template>
      </ui-list-row>
    </ui-list-group>

    <div class="surfaces-section__buttons">
      <ui-action-button
        :label="`Muskelgruppe: ${selectedMuscle}`"
        tone="secondary"
        @click="sheetOpen = true"
      />
      <ui-action-button
        label="Löschen bestätigen"
        tone="negative"
        :icon="icons.action.delete"
        @click="confirmOpen = true"
      />
    </div>
    <div class="surfaces-section__muted surfaces-section__event">
      Letztes Ereignis: {{ lastEvent }}
    </div>

    <surfaces-muscle-sheet
      v-model="sheetOpen"
      :selected="selectedMuscle"
      @select="selectedMuscle = $event"
    />
    <ui-confirm-dialog
      v-model="confirmOpen"
      title="Übung löschen?"
      message="„Bankdrücken eng“ wird aus 3 Plänen entfernt. Deine bisherigen Sätze bleiben erhalten."
      confirm-label="Löschen"
      cancel-label="Abbrechen"
      :icon="icons.action.delete"
      @confirm="lastEvent = 'Löschen bestätigt'"
    />
  </div>
</template>

<script>
import { defineComponent, reactive, ref } from 'vue'
import { icons } from '../../src/constants/icons.js'
import { UiActionButton, UiIconButton, UiStatusBadge } from '../../src/components/actions/index.js'
import { UiCard, UiConfirmDialog, UiListGroup, UiListRow, UiPageHeader } from '../../src/components/surfaces/index.js'
import SurfacesMuscleSheet from '../surfaces/surfacesMuscleSheet.vue'

const exercises = [
  { label: 'Bankdrücken', icon: icons.tracker.exercise, value: 'Brust', chevron: true },
  { label: 'Schrägbankdrücken KH', icon: icons.tracker.workout, value: 'Brust', chevron: true },
  { label: 'Kabelzug-Fliegende', icon: icons.tracker.cable, value: 'Brust', chevron: false },
  { label: 'Dips', icon: icons.tracker.muscle, chevron: true }
]

export default defineComponent({
  name: 'SurfacesSection',
  title: 'Flächen & Listen',
  components: {
    SurfacesMuscleSheet,
    UiActionButton,
    UiCard,
    UiConfirmDialog,
    UiIconButton,
    UiListGroup,
    UiListRow,
    UiPageHeader,
    UiStatusBadge
  },
  setup () {
    const selectedExercise = ref('Bankdrücken')
    const selectedMuscle = ref('Brust')
    const sheetOpen = ref(false)
    const confirmOpen = ref(false)
    const lastEvent = ref('–')
    const library = reactive([
      { label: 'Bankdrücken', description: 'Brust, Trizeps, Schultern · Langhantel · Verbund', favorite: true, own: false },
      { label: 'Kabelzug-Crossover', description: 'Brust · Kabelzug · Isolation', favorite: false, own: true },
      { label: 'Hackenschmidt-Kniebeuge mit sehr langem Namen', description: 'Quadrizeps, Gesäß, Beinbeuger · Maschine · Verbund', favorite: false, own: true }
    ])

    return { icons, exercises, library, selectedExercise, selectedMuscle, sheetOpen, confirmOpen, lastEvent }
  }
})
</script>

<style lang="scss">
.surfaces-section__caption {
  margin: 20px 4px var(--ui-space-2);
}

.surfaces-section__group {
  margin-top: 20px;
}

.surfaces-section__buttons {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: var(--ui-space-4);
}

.surfaces-section__muted {
  color: var(--ui-text-muted);
  font-size: var(--ui-font-13);
}

.surfaces-section__event {
  margin: var(--ui-space-2) 4px 0;
  font-size: var(--ui-font-12);
}
</style>
