<template>
  <div class="navigation-section">
    <ui-search-bar
      v-model="search"
      placeholder="Übung suchen"
      filter-label="Filter"
      :filter-count="filterCount"
      @filter="filterCount = filterCount === 0 ? 2 : 0"
    />
    <ui-search-bar
      v-model="search"
      class="navigation-section__gap"
      placeholder="Ohne Filter-Knopf (kein filterLabel)"
    />
    <ui-tab-pill
      v-model="tab"
      class="navigation-section__gap"
      :items="tabs"
    />
    <p class="navigation-section__event">
      Suche: „{{ search }}“ · Tab: {{ tab }} · Filter-Button schaltet den Zähler
    </p>

    <div class="ui-eyebrow navigation-section__caption">
      Navigation
    </div>
    <ui-nav-pill
      v-model="page"
      :items="navItems"
    />
    <p class="navigation-section__event">
      Leiste einer Detailseite statt der Nav-Kapsel (im App-Rahmen steht links „Zurück“)
    </p>
    <ui-action-bar class="navigation-section__gap">
      <ui-action-button
        pill
        label="Workout starten"
        :icon="icons.action.play"
      />
      <template #action>
        <ui-icon-button
          label="Übung hinzufügen"
          :icon="icons.action.add"
        />
      </template>
    </ui-action-bar>
    <ui-action-button
      class="navigation-section__gap"
      label="Seitenmenü öffnen"
      tone="secondary"
      block
      @click="menuOpen = true"
    />
    <p class="navigation-section__event">
      Seite: {{ page }} · Menüauswahl: {{ menuSelection }}
    </p>
    <ui-side-menu
      v-model="menuOpen"
      title="SchwarzenTracker"
      close-label="Menü schließen"
      :items="menuItems"
      @select="menuSelection = $event"
    >
      <template #footer>
        <p class="navigation-section__muted">
          Version 0.1.0
        </p>
      </template>
    </ui-side-menu>

    <div class="ui-eyebrow navigation-section__caption">
      Auswahl
    </div>
    <div class="navigation-section__fields">
      <ui-select-field
        v-model="muscle"
        label="Muskelgruppe"
        :options="muscles"
        searchable
        sheet-title="Muskelgruppe wählen"
        search-placeholder="Muskelgruppe suchen"
        empty-text="Keine Muskelgruppe gefunden"
        close-label="Schließen"
        test-id="muscle-select"
        @commit="commits += 1"
      />
      <ui-select-field
        v-model="equipment"
        label="Geräte"
        :options="equipmentOptions"
        multiple
        searchable
        sheet-title="Geräte wählen"
        search-placeholder="Gerät suchen"
        empty-text="Kein Gerät gefunden"
        close-label="Schließen"
        add-label="Hinzufügen"
        test-id="equipment-select"
        @commit="commits += 1"
      />
      <ui-select-field
        model-value="chest"
        label="Muskelgruppe (gesperrt)"
        :options="muscles"
        sheet-title="Muskelgruppe wählen"
        empty-text="Keine Muskelgruppe gefunden"
        close-label="Schließen"
        disable
      />
    </div>
    <p class="navigation-section__event">
      Commits: {{ commits }} · Geräte: {{ equipment.join(', ') }}
    </p>
  </div>
</template>

<script>
import { defineComponent, ref } from 'vue'
import { icons } from '../../src/constants/icons.js'
import { UiActionBar, UiNavPill, UiSearchBar, UiSelectField, UiSideMenu, UiTabPill } from '../../src/components/navigation/index.js'
import { UiActionButton, UiIconButton } from '../../src/components/actions/index.js'

const tabs = [
  { value: 'all', label: 'Alle', count: 128 },
  { value: 'favorites', label: 'Favoriten', count: 12 },
  { value: 'own', label: 'Eigene', count: 7 }
]

const navItems = [
  { value: 'training', label: 'Training', icon: icons.navigation.training },
  { value: 'plans', label: 'Pläne', icon: icons.navigation.plans },
  { value: 'exercises', label: 'Übungen', icon: icons.tracker.workout },
  { value: 'statistics', label: 'Statistik', icon: icons.navigation.statistics }
]

const menuItems = [
  { value: 'training', label: 'Training', icon: icons.navigation.training },
  { value: 'history', label: 'Verlauf', icon: icons.navigation.history },
  { value: 'calendar', label: 'Kalender', icon: icons.navigation.calendar },
  { value: 'unsent', label: 'Nicht übertragen', icon: icons.action.retry, count: 3 },
  { value: 'profile', label: 'Profil', icon: icons.navigation.profileOutline }
]

const muscles = [
  { value: 'chest', label: 'Brust', meta: '24 Übungen' },
  { value: 'back', label: 'Rücken', meta: '31 Übungen' },
  { value: 'shoulders', label: 'Schultern', meta: '18 Übungen' },
  { value: 'legs', label: 'Beine', meta: '27 Übungen' },
  { value: 'biceps', label: 'Bizeps', meta: '11 Übungen' },
  { value: 'triceps', label: 'Trizeps', meta: '12 Übungen' }
]

const equipmentOptions = [
  { value: 'barbell', label: 'Langhantel' },
  { value: 'bench', label: 'Flachbank' },
  { value: 'dumbbell', label: 'Kurzhantel' },
  { value: 'cable', label: 'Kabelzug' },
  { value: 'machine', label: 'Maschine' }
]

export default defineComponent({
  name: 'NavigationSection',
  title: 'Navigation & Auswahl',
  components: { UiActionBar, UiActionButton, UiIconButton, UiNavPill, UiSearchBar, UiSelectField, UiSideMenu, UiTabPill },
  setup () {
    return {
      icons,
      tabs,
      navItems,
      menuItems,
      muscles,
      equipmentOptions,
      search: ref(''),
      filterCount: ref(2),
      tab: ref('all'),
      page: ref('exercises'),
      menuOpen: ref(false),
      menuSelection: ref('–'),
      muscle: ref('chest'),
      equipment: ref(['barbell', 'bench']),
      commits: ref(0)
    }
  }
})
</script>

<style lang="scss">
.navigation-section__gap {
  margin-top: var(--ui-space-small);
}

.navigation-section__caption {
  margin: var(--ui-space-large) var(--ui-space-small) var(--ui-space-small);
}

.navigation-section__fields {
  display: grid;
  gap: var(--ui-space-large);
}

.navigation-section__event {
  margin: var(--ui-space-small) var(--ui-space-small) 0;
  font-size: var(--ui-font-text);
}

.navigation-section__muted {
  margin: 0 var(--ui-space-small);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
}
</style>
