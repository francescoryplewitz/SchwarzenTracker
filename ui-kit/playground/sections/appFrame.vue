<template>
  <div class="app-frame-section">
    <!-- The transform makes the fixed header and pill sit inside this demo box instead of the window -->
    <div class="app-frame-section__device">
      <div class="app-frame-section__scroller">
        <ui-app-frame @edge-swipe="swipes++">
          <template #status>
            <ui-status-badge
              label="Offline"
              tone="warning"
            />
          </template>

          <ui-app-page
            :title="currentItem.label"
            :subtitle="`Zurück links in der Nav-Kapsel, Aktionen neben dem Titel · Wisch vom Rand: ${swipes}`"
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
                label="Hinzufügen"
                :icon="icons.action.add"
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
import { UiNavPill } from '../../src/components/navigation/index.js'
import { UiAppFrame, UiAppPage, UiListGroup, UiListRow } from '../../src/components/surfaces/index.js'
import { UiTimerBar } from '../../src/components/tracker/index.js'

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
  components: { UiAppFrame, UiAppPage, UiIconButton, UiListGroup, UiListRow, UiNavPill, UiStatusBadge, UiTimerBar },
  setup () {
    const page = ref('training')
    const currentItem = computed(() => navItems.find(item => item.value === page.value))

    return { icons, navItems, rows, page, currentItem, swipes: ref(0) }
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

.app-frame-section__scroller {
  height: 100%;
  overflow-y: auto;
}
</style>
