<template>
  <div class="foundations-palette">
    <div class="ui-eyebrow foundations-palette__caption">
      Akzent
    </div>
    <div class="foundations-palette__card">
      <div class="foundations-palette__accents">
        <div
          v-for="swatch in accentSwatches"
          :key="swatch.label"
        >
          <div
            class="foundations-palette__chip"
            :style="{ background: swatch.color }"
          />
          <div class="foundations-palette__swatch-label">
            {{ swatch.label }}
          </div>
          <div class="foundations-palette__hint">
            {{ swatch.hint }}
          </div>
        </div>
      </div>
      <div class="foundations-palette__note">
        <q-icon :name="icons.status.infoOutline" />
        Mint ist Signal, keine Fläche: max. 5–10 % des Screens.
      </div>
    </div>

    <div class="ui-eyebrow foundations-palette__caption">
      Marke &amp; Rollen
    </div>
    <div class="foundations-palette__card">
      <div class="foundations-palette__brand">
        <div
          v-for="color in brandColors"
          :key="color.token"
        >
          <div
            class="foundations-palette__brand-chip"
            :style="{ background: `var(${color.token})` }"
          />
          <div class="foundations-palette__swatch-label">
            {{ color.label }}
          </div>
          <div class="foundations-palette__hint">
            {{ color.hex }}
          </div>
        </div>
      </div>
      <div class="foundations-palette__roles">
        <div
          v-for="role in roles"
          :key="role.token"
          class="foundations-palette__role"
        >
          <span
            class="foundations-palette__role-dot"
            :style="{ background: `var(${role.token})` }"
          />
          <span>{{ role.label }}</span>
          <span class="foundations-palette__hint foundations-palette__role-hex">{{ isDark ? role.dark : role.light }}</span>
        </div>
      </div>
      <div class="foundations-palette__tones">
        <div
          v-for="tone in tones"
          :key="tone.key"
          class="foundations-palette__tone"
        >
          <div
            class="foundations-palette__tone-solid"
            :style="{ background: `var(--ui-${tone.key})` }"
          >
            <q-icon :name="tone.icon" />
          </div>
          <div
            class="foundations-palette__tone-soft"
            :style="{ background: `var(--ui-${tone.key}-soft)`, color: `var(--ui-${tone.key})` }"
          >
            {{ tone.label }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { icons } from '../../src/index.js'

const brandColors = [
  { token: '--ui-navy-900', label: 'Navy 900', hex: '#040D16' },
  { token: '--ui-navy-800', label: 'Navy 800', hex: '#0E1B2A' },
  { token: '--ui-slate-500', label: 'Slate 500', hex: '#5B6B7D' },
  { token: '--ui-slate-300', label: 'Slate 300', hex: '#8FA0B3' },
  { token: '--ui-paper', label: 'Paper', hex: '#F4F6F8' },
  { token: '--ui-white', label: 'White', hex: '#FFFFFF' }
]

const roles = [
  { token: '--ui-bg', label: 'Hintergrund', dark: '#040D16', light: '#FFFFFF' },
  { token: '--ui-surface', label: 'Fläche', dark: '#0E1B2A', light: '#F4F6F8' },
  { token: '--ui-text', label: 'Text', dark: '#FFFFFF', light: '#040D16' },
  { token: '--ui-text-muted', label: 'Gedämpft', dark: '#8FA0B3', light: '#5B6B7D' }
]

const tones = [
  { key: 'positive', label: 'Positiv', icon: icons.status.positive },
  { key: 'warning', label: 'Warnung', icon: icons.status.warning },
  { key: 'negative', label: 'Fehler', icon: icons.status.negative },
  { key: 'info', label: 'Info', icon: icons.status.info }
]

export default defineComponent({
  name: 'FoundationsPalette',
  props: {
    isDark: { type: Boolean, required: true }
  },
  setup (props) {
    const accentSwatches = computed(() => props.isDark
      ? [
          { label: 'Signal Mint', hint: '#00FFC2 · Grafik, Text', color: 'var(--ui-accent)' },
          { label: 'Weich 12 %', hint: 'Aktiv', color: 'var(--ui-accent-soft)' },
          { label: 'Auf Mint', hint: '#040D16 · Navy', color: 'var(--ui-primary-on)' }
        ]
      : [
          { label: 'Mint 600', hint: '#00A884 · Grafik', color: 'var(--ui-accent)' },
          { label: 'Deep Mint', hint: '#007A62 · Text', color: 'var(--ui-accent-text)' },
          { label: 'Weich 10 %', hint: 'Aktiv', color: 'var(--ui-accent-soft)' }
        ])

    return { icons, accentSwatches, brandColors, roles, tones }
  }
})
</script>

<style lang="scss">
.foundations-palette__caption {
  margin: 18px 4px var(--ui-space-2);
}

.foundations-palette__card {
  padding: var(--ui-space-3);
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius-card);
  background: var(--ui-surface);
}

.foundations-palette__accents {
  display: grid;
  grid-template-columns: 1.3fr 1fr 1fr;
  gap: var(--ui-space-2);
}

.foundations-palette__chip {
  height: 40px;
  border-radius: var(--ui-radius-button);
  box-shadow: inset 0 0 0 1px var(--ui-line);
}

.foundations-palette__swatch-label {
  margin-top: 5px;
  font-size: var(--ui-font-12);
  font-weight: var(--ui-weight-medium);
  white-space: nowrap;
}

.foundations-palette__hint {
  color: var(--ui-text-muted);
  font-size: 10.5px;
  font-variant-numeric: tabular-nums;
}

.foundations-palette__note {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--ui-line);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-12);

  .q-icon {
    color: var(--ui-accent-text);
    font-size: 15px;
  }
}

.foundations-palette__brand {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 5px;

  .foundations-palette__swatch-label {
    font-size: 10.5px;
  }
}

.foundations-palette__brand-chip {
  height: 28px;
  border-radius: var(--ui-radius-sm);
  box-shadow: inset 0 0 0 1px var(--ui-line-strong);
}

.foundations-palette__roles {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px var(--ui-space-3);
  margin-top: var(--ui-space-3);
  padding-top: 10px;
  border-top: 1px solid var(--ui-line);
  font-size: var(--ui-font-13);
}

.foundations-palette__role {
  display: flex;
  align-items: center;
  gap: 7px;
}

.foundations-palette__role-dot {
  width: 14px;
  height: 14px;
  border-radius: 4px;
  box-shadow: inset 0 0 0 1px var(--ui-line-strong);
}

.foundations-palette__role-hex {
  margin-left: auto;
}

.foundations-palette__tones {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--ui-space-2);
  margin-top: var(--ui-space-3);
}

.foundations-palette__tone {
  overflow: hidden;
  border-radius: var(--ui-radius-button);
}

.foundations-palette__tone-solid {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 30px;
  color: var(--ui-on-tone);
  font-size: 17px;
}

.foundations-palette__tone-soft {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 28px;
  font-size: var(--ui-font-12);
  font-weight: var(--ui-weight-medium);
}

</style>
