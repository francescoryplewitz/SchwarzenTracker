<template>
  <ui-app-page
    :title="t('plans.title')"
    :subtitle="t('plans.count', { shown: visiblePlans.length, total: plans.length })"
  >
    <template #actions>
      <ui-icon-button
        variant="glass"
        :label="t('plans.create.title')"
        :icon="icons.action.add"
        data-test="plans-create"
        @click="createOpen = true"
      />
    </template>
    <unsent-notice />
    <ui-search-bar
      v-model="search"
      :placeholder="t('plans.search')"
      :filter-label="t('plans.filters.title')"
      :filter-count="chips.length"
      test-id="plans-search"
      @filter="filterOpen = true"
    />
    <div
      v-if="chips.length > 0"
      class="row q-gutter-sm"
    >
      <ui-filter-chip
        v-for="chip in chips"
        :key="chip.key"
        :label="chip.label"
        :remove-label="t('plans.filters.remove', { filter: chip.label })"
        :test-id="`plans-chip-${chip.key}`"
        @remove="chip.remove"
      />
    </div>
    <plan-list
      v-if="visiblePlans.length > 0"
      :plans="visiblePlans"
      :failed-ids="failedIds"
    />
    <ui-empty-state
      v-else-if="plans.length > 0"
      :title="t('plans.noResultsTitle')"
      :description="t('plans.noResultsDescription')"
      :icon="icons.form.search"
      data-test="plans-no-results"
    >
      <template #action>
        <ui-action-button
          :label="t('plans.filters.resetAll')"
          tone="secondary"
          data-test="plans-reset"
          @click="resetAll"
        />
      </template>
    </ui-empty-state>
    <ui-empty-state
      v-else-if="loaded"
      :title="t('plans.emptyTitle')"
      :description="t('plans.emptyDescription')"
      :icon="icons.navigation.plans"
      data-test="plans-empty"
    />
    <plan-filter-sheet
      v-model="filterOpen"
      :filters="filters"
    />
    <plan-create-sheet
      v-model="createOpen"
      @created="openPlan"
    />
  </ui-app-page>
</template>

<script>
import { computed, defineComponent, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { UiActionButton, UiAppPage, UiEmptyState, UiFilterChip, UiIconButton, UiSearchBar, icons } from '@schwarzentracker/ui-kit'
import { failedPlanIds, listPlans } from '../plans/planStore.js'
import { lastSyncedAt } from '../offline/sync.js'
import { failedCount } from '../outbox/unsentEntries.js'
import UnsentNotice from '../components/unsentNotice.vue'
import PlanList from '../components/plans/planList.vue'
import PlanFilterSheet from '../components/plans/planFilterSheet.vue'
import PlanCreateSheet from '../components/plans/planCreateSheet.vue'
import { activeFilterChips, createFilters, matchesFilters, resetFilters } from '../components/plans/planFilters.js'

export default defineComponent({
  name: 'PlansPage',

  components: {
    UiActionButton,
    UiAppPage,
    UiEmptyState,
    UiFilterChip,
    UiIconButton,
    UiSearchBar,
    UnsentNotice,
    PlanList,
    PlanFilterSheet,
    PlanCreateSheet
  },

  setup () {
    const { t } = useI18n()
    const router = useRouter()
    const plans = ref([])
    const failedIds = ref(new Set())
    const loaded = ref(false)
    const search = ref('')
    const filters = reactive(createFilters())
    const filterOpen = ref(false)
    const createOpen = ref(false)

    const visiblePlans = computed(() => plans.value.filter(plan => matchesFilters(plan, filters, search.value)))
    const chips = computed(() => activeFilterChips(t, filters))

    // A sync brings new server data, a failed or resolved outbox entry changes the badges
    watch([lastSyncedAt, failedCount], async () => {
      plans.value = await listPlans()
      failedIds.value = await failedPlanIds()
      loaded.value = true
    }, { immediate: true })

    const resetAll = () => {
      search.value = ''
      resetFilters(filters)
    }

    const openPlan = plan => router.push(`/plans/${plan.id}`)

    return { t, icons, plans, failedIds, loaded, search, filters, filterOpen, createOpen, visiblePlans, chips, resetAll, openPlan }
  }
})
</script>
