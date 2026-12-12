<template>
  <div class="app-frame-section">
    <!-- The transform makes the fixed header and pill sit inside this demo box instead of the window -->
    <div class="app-frame-section__device">
      <div class="app-frame-section__scroller">
        <ui-app-frame>
          <template #start>
            <ui-icon-button
              label="Menü öffnen"
              :icon="icons.navigation.menu"
              variant="glass"
            />
          </template>
          <template #center>
            <ui-status-badge
              label="Offline"
              tone="warning"
            />
          </template>

          <ui-app-page
            :title="currentItem.label"
            subtitle="Zurück und Aktionen von UiAppPage stehen in der Kopfzeile, Zurück ersetzt das Menü"
          >
            <template #badges>
              <ui-status-badge
                label="Tag A"
                tone="info"
                :dot="false"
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
                variant="glass"
              />
            </template>
            <template #actions>
              <ui-icon-button
                label="Hinzufügen"
                :icon="icons.action.add"
                variant="glass"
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
              <ui-timer-pill
                :remaining-seconds="108"
                :total-seconds="150"
                label="Pause"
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
import { UiNavPill } from '../../src/components/navigation/index.js'
import { UiAppFrame, UiAppPage, UiListGroup, UiListRow } from '../../src/components/surfaces/index.js'
import { UiTimerPill } from '../../src/components/tracker/index.js'

const navItems = [
  { value: 'training', label: 'Training', icon: icons.navigation.training },
  { value: 'plans', label: 'Pläne', icon: icons.navigation.plans },
  { value: 'exercises', label: 'Übungen', icon: icons.tracker.exercise },
  { value: 'statistics', label: 'Statistik', icon: icons.navigation.statistics }
]

const rows = Array.from({ length: 12 }, (value, index) => index + 1)

export default defineComponent({
  name: 'AppFrameSection',
  title: 'App-Rahmen',
  components: { UiAppFrame, UiAppPage, UiIconButton, UiListGroup, UiListRow, UiNavPill, UiStatusBadge, UiTimerPill },
  setup () {
    const page = ref('training')
    const currentItem = computed(() => navItems.find(item => item.value === page.value))

    return { icons, navItems, rows, page, currentItem }
  }
})
</script>

<style lang="scss">
.app-frame-section__device {
  height: 640px;
  overflow: hidden;
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius-panel);
  transform: translateZ(0);
}

.app-frame-section__scroller {
  height: 100%;
  overflow-y: auto;
}
</style>
