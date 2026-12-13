<template>
  <div class="actions-hero-card">
    <svg
      class="actions-hero-card__chart"
      viewBox="0 0 358 120"
      preserveAspectRatio="none"
    >
      <line
        v-for="y in [30, 60, 90]"
        :key="y"
        x1="0"
        x2="358"
        :y1="y"
        :y2="y"
        class="actions-hero-card__grid"
      />
      <polyline
        points="16,96 52,81 88,86 125,66 161,71 197,56 233,46 270,51 306,36 342,26"
        class="actions-hero-card__line"
      />
      <circle
        cx="342"
        cy="26"
        r="4"
        class="actions-hero-card__dot"
      />
    </svg>
    <div class="actions-hero-card__buttons">
      <ui-icon-button
        label="Zurück"
        :icon="icons.navigation.back"
        variant="glass"
      />
      <ui-action-menu
        label="Weitere Aktionen"
        variant="glass"
        :actions="menuActions"
        @select="$emit('select', $event)"
      />
    </div>
    <div class="actions-hero-card__kpi ui-num">
      88 kg<span>+4 %</span>
    </div>
    <div class="actions-hero-card__title">
      <small class="ui-eyebrow">Push-Tag</small>
      Oberkörper A
    </div>
  </div>
</template>

<script>
import { defineComponent } from 'vue'
import { icons } from '../../src/constants/icons.js'
import { UiActionMenu, UiIconButton } from '../../src/components/actions/index.js'

const menuActions = [
  { key: 'copy', label: 'Duplizieren', icon: icons.action.copy },
  { key: 'share', label: 'Teilen', icon: icons.action.share },
  { key: 'delete', label: 'Löschen', icon: icons.action.delete, tone: 'negative' }
]

export default defineComponent({
  name: 'ActionsHeroCard',
  components: { UiActionMenu, UiIconButton },
  emits: ['select'],
  setup () {
    return { icons, menuActions }
  }
})
</script>

<style lang="scss">
// The hero card stays navy in both modes, so it uses brand tokens instead of roles
.actions-hero-card {
  position: relative;
  height: 250px;
  overflow: hidden;
  border-radius: var(--ui-radius-card);
  background: var(--ui-navy-800);
  box-shadow: inset 0 0 0 1px rgba(143, 160, 179, 0.16);
  color: var(--ui-white);
}

.actions-hero-card__chart {
  position: absolute;
  left: 0;
  bottom: 56px;
  width: 100%;
  height: 120px;
}

.actions-hero-card__grid {
  stroke: rgba(143, 160, 179, 0.16);
}

.actions-hero-card__line {
  fill: none;
  stroke: var(--ui-mint-signal);
  stroke-width: 1.5;
  stroke-linejoin: round;
}

.actions-hero-card__dot {
  fill: var(--ui-mint-signal);
}

.actions-hero-card__buttons {
  position: absolute;
  top: var(--ui-space-3);
  left: var(--ui-space-3);
  right: var(--ui-space-3);
  display: flex;
  justify-content: space-between;
}

.actions-hero-card__kpi {
  position: absolute;
  top: 68px;
  left: var(--ui-space-4);
  font-size: var(--ui-font-28);
  font-weight: var(--ui-weight-light);

  span {
    margin-left: 6px;
    color: var(--ui-mint-signal);
    font-size: var(--ui-font-13);
    font-weight: var(--ui-weight-medium);
  }
}

.actions-hero-card__title {
  position: absolute;
  left: var(--ui-space-4);
  bottom: 14px;
  font-size: var(--ui-font-20);
  font-weight: var(--ui-weight-light);

  small {
    display: block;
    color: var(--ui-slate-300);
  }
}
</style>
