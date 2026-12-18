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
              :style="{ borderRadius: radius.token.startsWith('--') ? `var(${radius.token})` : radius.token }"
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
            v-for="space in spaces"
            :key="space.token"
            class="foundations-section__space"
          >
            <span class="foundations-section__spec foundations-section__space-label">{{ space.label }}</span>
            <span
              class="foundations-section__space-bar"
              :style="{ width: `calc(var(${space.token}) * 2.4)` }"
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
        <span class="foundations-section__glass-tag">Glas</span>
      </div>
      <div class="ui-glass foundations-section__glass-pill">
        <span
          v-for="(icon, index) in navIcons"
          :key="icon"
          class="foundations-section__pill-item"
          :class="{ 'foundations-section__pill-item--active': index === 0 }"
        >
          <q-icon :name="icon" />
        </span>
      </div>
      <div class="ui-glass foundations-section__glass-fab">
        <q-icon :name="icons.action.add" />
      </div>
    </div>
    <div class="foundations-section__legend">
      <span><b>Glas</b> · .ui-glass – schwebende Elemente; Karten und Listen nutzen .ui-group</span>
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
  { text: 'Push Day', spec: '28 · 400 Titel', style: { fontSize: 'var(--ui-font-title)', lineHeight: '34px' } },
  { text: 'Bankdrücken', spec: '15 · 400 Text', style: { fontSize: 'var(--ui-font-text)' } },
  { text: 'Heutiges Training', spec: '15 · 500 hervorgehoben', style: { fontSize: 'var(--ui-font-text)', fontWeight: 500 } },
  { text: 'Zuletzt: Mo, 1. Dez.', spec: '15 · 400 gedämpft', style: { fontSize: 'var(--ui-font-text)', color: 'var(--ui-text-muted)' } },
  { text: 'Satz 2 von 3', spec: '15 · 500 Eyebrow', className: 'ui-eyebrow' }
]

const radii = [
  { token: '--ui-radius', label: '10 Felder', active: true },
  { token: '--ui-radius-large', label: '26 Karten' },
  { token: '--ui-radius-round', label: 'Kapsel' }
]

const spaces = [
  { token: '--ui-space-small', label: '8 klein' },
  { token: '--ui-space-large', label: '16 groß' }
]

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
  margin-bottom: 0;
  color: var(--ui-accent-text);
}

.foundations-section__display {
  font-size: var(--ui-font-title);
  font-weight: var(--ui-weight-regular);
  line-height: 34px;
}

.foundations-section__meta {
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
}

.foundations-section__caption {
  margin: var(--ui-space-large) var(--ui-space-small) var(--ui-space-small);
}

.foundations-section__card {
  padding: var(--ui-space-small);
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius);
  background: var(--ui-surface);
}

.foundations-section__touch {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--ui-space-small);
  margin-top: var(--ui-space-small);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
}

.foundations-section__type {
  padding: var(--ui-space-small) var(--ui-space-small);
}

.foundations-section__type-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--ui-space-small);
  padding: var(--ui-space-small) 0;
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
  font-size: var(--ui-font-text);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.foundations-section__grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--ui-space-small);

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
  gap: var(--ui-space-small) var(--ui-space-small);
  text-align: center;

  .foundations-section__spec {
    margin-top: 0;
    font-size: var(--ui-font-text);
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
  gap: var(--ui-space-small);
}

.foundations-section__space-label {
  width: 16px;
  text-align: right;
}

.foundations-section__space-bar {
  height: 10px;
  border-radius: var(--ui-radius);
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
  border-radius: var(--ui-radius);
  background: var(--ui-surface);
}

.foundations-section__bars {
  position: absolute;
  inset: 36px 18px 0;
  display: flex;
  align-items: flex-end;
  gap: var(--ui-space-small);

  span {
    flex: 1;
    border-radius: var(--ui-radius) var(--ui-radius) 0 0;
  }
}

.foundations-section__glass-bar {
  position: absolute;
  top: 0;
  right: 0;
  left: 0;
  display: flex;
  align-items: center;
  gap: var(--ui-space-small);
  height: var(--ui-touch-min);
  padding: 0 var(--ui-space-small) 0 var(--ui-space-small);
  font-size: var(--ui-font-text);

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
  font-size: var(--ui-font-text);
}

.foundations-section__glass-pill {
  position: absolute;
  bottom: 14px;
  left: var(--ui-space-large);
  display: flex;
  align-items: center;
  gap: 0;
  height: 56px;
  padding: 0 var(--ui-space-small);
  border-radius: var(--ui-radius);
}

.foundations-section__pill-item {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: var(--ui-touch-min);
  border-radius: var(--ui-radius);
  color: var(--ui-text);
  font-size: 23px;
}

.foundations-section__pill-item--active {
  background: var(--ui-accent-soft);
  color: var(--ui-accent-text);
}

.foundations-section__glass-fab {
  position: absolute;
  right: var(--ui-space-large);
  bottom: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  border-radius: var(--ui-radius);
  color: var(--ui-accent-text);
  font-size: 26px;
}

.foundations-section__legend {
  display: flex;
  flex-direction: column;
  gap: 0;
  margin: var(--ui-space-small) var(--ui-space-small) 0;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);

  b {
    color: var(--ui-text);
    font-weight: var(--ui-weight-medium);
  }
}

.foundations-section__buttons {
  display: grid;
  gap: var(--ui-space-small);
}

.foundations-section__button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--ui-space-small);
  width: 100%;
  height: var(--ui-row-height);
  border: 0;
  border-radius: var(--ui-radius);
  background: var(--ui-primary-bg);
  color: var(--ui-primary-on);
  font: var(--ui-weight-medium) var(--ui-font-text) var(--ui-font-family);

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
