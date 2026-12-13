<template>
  <div class="foundations-section">
    <div class="ui-eyebrow foundations-section__eyebrow">
      UI Kit · Grundlagen
    </div>
    <div class="foundations-section__display">
      Stilübersicht
    </div>
    <div class="foundations-section__meta">
      {{ isDark ? 'Dunkles Design (Standard)' : 'Helles Design' }} · Jost / Navy / Mint
    </div>

    <foundations-palette :is-dark="isDark" />

    <div class="ui-eyebrow foundations-section__caption">
      Typografie · Jost
    </div>
    <div class="foundations-section__card foundations-section__type">
      <div
        v-for="sample in typeScale"
        :key="sample.spec"
        class="foundations-section__type-row"
      >
        <span
          :class="sample.className"
          :style="sample.style"
        >{{ sample.text }}</span>
        <span class="foundations-section__spec">{{ sample.spec }}</span>
      </div>
    </div>

    <div class="foundations-section__grid">
      <div>
        <div class="ui-eyebrow foundations-section__caption">
          Radien
        </div>
        <div class="foundations-section__card foundations-section__radii">
          <div
            v-for="radius in radii"
            :key="radius.token"
            :class="{ 'foundations-section__radius--wide': radius.wide }"
          >
            <div
              class="foundations-section__radius-box"
              :class="{ 'foundations-section__radius-box--active': radius.active }"
              :style="{ borderRadius: `var(${radius.token})` }"
            />
            <div class="foundations-section__spec">
              {{ radius.label }}
            </div>
          </div>
        </div>
      </div>
      <div>
        <div class="ui-eyebrow foundations-section__caption">
          Abstände
        </div>
        <div class="foundations-section__card foundations-section__spacing">
          <div
            v-for="(space, index) in spaces"
            :key="space"
            class="foundations-section__space"
          >
            <span class="foundations-section__spec foundations-section__space-label">{{ space }}</span>
            <span
              class="foundations-section__space-bar"
              :class="{ 'foundations-section__space-bar--active': space === 16 }"
              :style="{ width: `calc(var(--ui-space-${index + 1}) * 2.4)` }"
            />
          </div>
        </div>
      </div>
    </div>

    <div class="ui-eyebrow foundations-section__caption">
      Glas
    </div>
    <div class="foundations-section__backdrop">
      <div class="foundations-section__bars">
        <span
          v-for="(bar, index) in backdropBars"
          :key="index"
          :style="{ height: `${bar.height}%`, background: `var(--ui-${bar.tone})` }"
        />
      </div>
      <div class="ui-glass foundations-section__glass-bar">
        <q-icon :name="icons.navigation.chevronLeft" />
        <span class="foundations-section__glass-title">Kniebeuge · Verlauf</span>
        <span class="foundations-section__glass-tag">Flach</span>
      </div>
      <div class="ui-glass--liquid foundations-section__glass-pill">
        <span
          v-for="(icon, index) in navIcons"
          :key="icon"
          class="foundations-section__pill-item"
          :class="{ 'foundations-section__pill-item--active': index === 0 }"
        >
          <q-icon :name="icon" />
        </span>
      </div>
      <div class="ui-glass--liquid foundations-section__glass-fab">
        <q-icon :name="icons.action.add" />
      </div>
    </div>
    <div class="foundations-section__legend">
      <span><b>Flach</b> · .ui-glass – Kopfzeilen, Leisten</span>
      <span><b>Flüssig</b> · .ui-glass--liquid – Pills, Panels, Rahmen-Buttons</span>
    </div>

    <div class="ui-eyebrow foundations-section__caption">
      Buttons
    </div>
    <div class="foundations-section__buttons">
      <button
        type="button"
        class="foundations-section__button"
      >
        <q-icon :name="icons.action.play" />
        Training starten
      </button>
      <button
        type="button"
        class="foundations-section__button foundations-section__button--ghost"
      >
        <q-icon :name="icons.action.edit" />
        Plan bearbeiten
      </button>
    </div>
    <div class="foundations-section__touch">
      <q-icon :name="icons.action.tap" />
      Touch-Ziel ≥ 44 px · Zeilenhöhe 52 px
    </div>

    <div class="ui-eyebrow foundations-section__caption">
      Format (DE/EN)
    </div>
    <div class="foundations-section__card foundations-section__type">
      <div
        v-for="sample in formatSamples"
        :key="sample.label"
        class="foundations-section__type-row"
      >
        <span>{{ sample.label }}</span>
        <span class="ui-num">{{ sample.value }}</span>
      </div>
    </div>
  </div>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { useQuasar } from 'quasar'
import { icons, useUiFormat } from '../../src/index.js'
import FoundationsPalette from '../foundations/foundationsPalette.vue'

const typeScale = [
  { text: 'Push Day', spec: '28 · 300', style: { fontSize: 'var(--ui-font-28)', fontWeight: 300, lineHeight: '34px' } },
  { text: 'Woche 12', spec: '20 · 300', style: { fontSize: 'var(--ui-font-20)', fontWeight: 300 } },
  { text: 'Heutiges Training', spec: '17,5 · 400', style: { fontSize: 'var(--ui-font-17)' } },
  { text: 'Oberkörper A', spec: '16 · 400', style: { fontSize: 'var(--ui-font-16)' } },
  { text: 'Bankdrücken', spec: '15 · 400 · Zeile', style: { fontSize: 'var(--ui-font-15)' } },
  { text: 'Halte die Schulterblätter zusammen.', spec: '14 · 400', style: { fontSize: 'var(--ui-font-14)' } },
  { text: '3×8 · 80 kg', spec: '13 · 500 Zahl', className: 'ui-num', style: { fontSize: 'var(--ui-font-13)' } },
  { text: 'Zuletzt: Mo, 1. Dez.', spec: '12 · 400', style: { fontSize: 'var(--ui-font-12)', color: 'var(--ui-text-muted)' } },
  { text: 'Satz 2 von 3', spec: '11 · Eyebrow', className: 'ui-eyebrow' }
]

const radii = [
  { token: '--ui-radius-sm', label: '8' },
  { token: '--ui-radius-button', label: '10 Button' },
  { token: '--ui-radius-card', label: '14 Karte', active: true },
  { token: '--ui-radius-menu', label: '18 Menü' },
  { token: '--ui-radius-sheet', label: '24 Sheet' },
  { token: '--ui-radius-panel', label: '28 Panel' },
  { token: '--ui-radius-pill', label: 'Pill', wide: true }
]

const spaces = [4, 8, 12, 16, 20, 24, 32]

const backdropBars = [
  { height: 38, tone: 'accent' },
  { height: 62, tone: 'info' },
  { height: 48, tone: 'warning' },
  { height: 80, tone: 'negative' },
  { height: 66, tone: 'positive' },
  { height: 92, tone: 'accent' },
  { height: 74, tone: 'info' },
  { height: 100, tone: 'warning' },
  { height: 84, tone: 'negative' }
]

const navIcons = [icons.tracker.workout, icons.navigation.statistics, icons.navigation.calendar, icons.navigation.profile]

export default defineComponent({
  name: 'FoundationsSection',
  title: 'Grundlagen',
  components: { FoundationsPalette },
  setup () {
    const $q = useQuasar()
    const { formatNumber, formatDate, formatDuration } = useUiFormat()
    const isDark = computed(() => $q.dark.isActive)

    const formatSamples = computed(() => [
      { label: 'Gewicht', value: formatNumber(82.5, { decimals: 1 }) },
      { label: 'Volumen', value: formatNumber(12450) },
      { label: 'Datum', value: formatDate('2026-12-01') },
      { label: 'Pause', value: formatDuration(90) }
    ])

    return {
      icons,
      isDark,
      typeScale,
      radii,
      spaces,
      backdropBars,
      navIcons,
      formatSamples
    }
  }
})
</script>

<style lang="scss">
.foundations-section__eyebrow {
  margin-bottom: 2px;
  color: var(--ui-accent-text);
}

.foundations-section__display {
  font-size: var(--ui-font-28);
  font-weight: var(--ui-weight-light);
  line-height: 34px;
  letter-spacing: -0.01em;
}

.foundations-section__meta {
  color: var(--ui-text-muted);
  font-size: var(--ui-font-13);
}

.foundations-section__caption {
  margin: 18px 4px var(--ui-space-2);
}

.foundations-section__card {
  padding: var(--ui-space-3);
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius-card);
  background: var(--ui-surface);
}

.foundations-section__touch {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin-top: 10px;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-12);
}

.foundations-section__type {
  padding: var(--ui-space-1) var(--ui-space-3);
}

.foundations-section__type-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--ui-space-2);
  padding: 6px 0;
  border-bottom: 1px solid var(--ui-line);

  &:last-child {
    border-bottom: 0;
  }

  > span:first-child {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
}

.foundations-section__spec {
  color: var(--ui-text-muted);
  font-size: var(--ui-font-11);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.foundations-section__grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;

  > div {
    display: flex;
    flex-direction: column;
  }

  .foundations-section__card {
    flex: 1;
  }
}

.foundations-section__radii {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--ui-space-2) 6px;
  text-align: center;

  .foundations-section__spec {
    margin-top: 2px;
    font-size: 10px;
  }
}

.foundations-section__radius--wide {
  grid-column: span 3;
}

.foundations-section__radius-box {
  height: 32px;
  border: 1.5px solid var(--ui-line-strong);
}

.foundations-section__radius-box--active {
  border-color: var(--ui-accent);
}

.foundations-section__spacing {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.foundations-section__space {
  display: flex;
  align-items: center;
  gap: var(--ui-space-2);
}

.foundations-section__space-label {
  width: 16px;
  text-align: right;
}

.foundations-section__space-bar {
  height: 10px;
  border-radius: 3px;
  background: var(--ui-text-muted);
  opacity: 0.55;
}

.foundations-section__space-bar--active {
  background: var(--ui-accent);
  opacity: 1;
}

.foundations-section__backdrop {
  position: relative;
  height: 190px;
  overflow: hidden;
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius-sheet);
  background: var(--ui-surface);
}

.foundations-section__bars {
  position: absolute;
  inset: 36px 18px 0;
  display: flex;
  align-items: flex-end;
  gap: 10px;

  span {
    flex: 1;
    border-radius: 6px 6px 0 0;
  }
}

.foundations-section__glass-bar {
  position: absolute;
  top: 0;
  right: 0;
  left: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  height: var(--ui-touch-min);
  padding: 0 var(--ui-space-3) 0 var(--ui-space-2);
  font-size: var(--ui-font-15);

  .q-icon {
    color: var(--ui-accent-text);
    font-size: 24px;
  }
}

.foundations-section__glass-title {
  flex: 1;
}

.foundations-section__glass-tag {
  color: var(--ui-text-muted);
  font-size: var(--ui-font-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.foundations-section__glass-pill {
  position: absolute;
  bottom: 14px;
  left: var(--ui-space-4);
  display: flex;
  align-items: center;
  gap: 2px;
  height: 56px;
  padding: 0 6px;
  border-radius: var(--ui-radius-pill);
}

.foundations-section__pill-item {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: var(--ui-touch-min);
  border-radius: var(--ui-radius-pill);
  color: var(--ui-text);
  font-size: 23px;
}

.foundations-section__pill-item--active {
  background: var(--ui-accent-soft);
  color: var(--ui-accent-text);
}

.foundations-section__glass-fab {
  position: absolute;
  right: var(--ui-space-4);
  bottom: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  border-radius: var(--ui-radius-pill);
  color: var(--ui-accent-text);
  font-size: 26px;
}

.foundations-section__legend {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: var(--ui-space-2) 4px 0;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-12);

  b {
    color: var(--ui-text);
    font-weight: var(--ui-weight-medium);
  }
}

.foundations-section__buttons {
  display: grid;
  gap: 10px;
}

.foundations-section__button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--ui-space-2);
  width: 100%;
  height: var(--ui-row-height);
  border: 0;
  border-radius: var(--ui-radius-button);
  background: var(--ui-primary-bg);
  color: var(--ui-primary-on);
  font: var(--ui-weight-medium) var(--ui-font-16) var(--ui-font-family);
  letter-spacing: 0.02em;

  .q-icon {
    font-size: 21px;
  }
}

.foundations-section__button--ghost {
  border: 1px solid var(--ui-line-strong);
  background: transparent;
  color: var(--ui-text);
  font-weight: var(--ui-weight-regular);
}
</style>
