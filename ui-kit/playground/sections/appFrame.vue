<template>
  <div class="app-frame-section">
    <!-- The transform makes the fixed header and pill sit inside this demo box instead of the window -->
    <div class="app-frame-section__device">
      <div class="app-frame-section__scroller">
        <ui-app-frame
          v-model:menu-open="menuOpen"
          menu-close-label="Menü schließen"
        >
          <template #menu>
            <ui-side-menu
              title="Menü"
              :items="menuItems"
              :actions="menuActions"
              @select="menuOpen = false"
            >
              <template #header>
                <h2 class="app-frame-section__name">
                  Alex Beispiel
                </h2>
              </template>
              <template #setting>
                <ui-inline-choice
                  v-model="locale"
                  label="Sprache"
                  :icon="icons.navigation.language"
                  :options="locales"
                />
              </template>
            </ui-side-menu>
          </template>
          <template #status>
            <ui-status-badge
              label="Offline"
              tone="warning"
            />
          </template>

          <ui-app-page
            :title="currentItem.label"
            subtitle="Zurück links in der Nav-Kapsel, Aktionen neben dem Titel; ein Wisch vom Rand drückt Zurück"
          >
            <template #badges>
              <ui-status-badge
                label="Tag A"
                tone="info"
              />
              <ui-status-badge
                label="Läuft"
                tone="positive"
              />
            </template>
            <template #start>
              <ui-icon-button
                label="Zurück"
                :icon="icons.navigation.back"
              />
            </template>
            <template #actions>
              <ui-icon-button
                label="Menü öffnen"
                :icon="icons.navigation.menu"
                @click="menuOpen = true"
              />
            </template>
            <ui-list-group caption="Inhalt">
              <ui-list-row
                v-for="row in rows"
                :key="row"
                :label="`Eintrag ${row}`"
                chevron
              />
            </ui-list-group>
            <template #floating>
              <ui-timer-bar
                duration="0:05:30"
                :rest-remaining-seconds="108"
                :rest-total-seconds="150"
                rest-running
                :expanded="false"
                pause-label="Pausieren"
                resume-label="Fortsetzen"
                duration-label="Läuft seit"
                rest-label="Pause"
                total-label="von"
                minus-label="−15 s"
                plus-label="+15 s"
                skip-label="Überspringen"
                rest-pause-label="Pause anhalten"
                rest-resume-label="Pause fortsetzen"
                collapse-label="Zuklappen"
              />
            </template>
          </ui-app-page>

          <template #bottom>
            <ui-nav-pill
              v-model="page"
              :items="navItems"
            />
          </template>
        </ui-app-frame>
      </div>
    </div>
  </div>
</template>

<script>
import { computed, defineComponent, ref } from 'vue'
import { icons } from '../../src/constants/icons.js'
import { UiIconButton, UiStatusBadge } from '../../src/components/actions/index.js'
import { UiInlineChoice } from '../../src/components/inputs/index.js'
import { UiNavPill, UiSideMenu } from '../../src/components/navigation/index.js'
import { UiAppFrame, UiAppPage, UiListGroup, UiListRow } from '../../src/components/surfaces/index.js'
import { UiTimerBar } from '../../src/components/tracker/index.js'

const navItems = [
  { value: 'training', label: 'Training', icon: icons.navigation.training },
  { value: 'plans', label: 'Pläne', icon: icons.navigation.plans },
  { value: 'exercises', label: 'Übungen', icon: icons.tracker.exercise },
  { value: 'statistics', label: 'Statistik', icon: icons.navigation.statistics }
]

const menuItems = [
  { value: 'unsent', label: 'Nicht übertragen', icon: icons.action.retry, count: 3 }
]
const menuActions = [
  { value: 'signOut', label: 'Abmelden', icon: icons.navigation.logout },
  { value: 'delete', label: 'Konto löschen' }
]
const locales = [{ value: 'de', label: 'Deutsch' }, { value: 'en', label: 'English' }]

const rows = Array.from({ length: 12 }, (value, index) => index + 1)

export default defineComponent({
  name: 'AppFrameSection',
  title: 'App-Rahmen',
  components: { UiAppFrame, UiAppPage, UiIconButton, UiInlineChoice, UiListGroup, UiListRow, UiNavPill, UiSideMenu, UiStatusBadge, UiTimerBar },
  setup () {
    const page = ref('training')
    const currentItem = computed(() => navItems.find(item => item.value === page.value))

    return { icons, navItems, menuItems, menuActions, locales, rows, page, currentItem, menuOpen: ref(false), locale: ref('de') }
  }
})
</script>

<style lang="scss">
.app-frame-section__device {
  height: 640px;
  overflow: hidden;
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius);
  transform: translateZ(0);
}

.app-frame-section__name {
  margin: 0;
  font-size: var(--ui-font-title);
  font-weight: var(--ui-weight-medium);
}

.app-frame-section__scroller {
  height: 100%;
  overflow-y: auto;
}
</style>
