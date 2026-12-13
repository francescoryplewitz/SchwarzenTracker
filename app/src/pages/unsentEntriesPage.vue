<template>
  <ui-app-page
    :title="t('unsent.title')"
    :subtitle="entries.length ? t('unsent.subtitle', entries.length) : undefined"
  >
    <template #start>
      <ui-icon-button
        variant="glass"
        :label="t('unsent.back')"
        :icon="icons.navigation.back"
        data-test="unsent-back"
        @click="router.back()"
      />
    </template>
    <template v-if="entries.length">
      <ui-notice-banner
        tone="info"
        :title="t('unsent.discardHint.title')"
        :description="t('unsent.discardHint.description')"
      />
      <ui-list-group
        v-for="group in groups"
        :key="group.domain"
        :caption="t(`unsent.domains.${group.domain}`)"
        :data-test="`unsent-group-${group.domain}`"
      >
        <ui-list-row
          v-for="entry in group.entries"
          :key="entry.id"
          :label="entry.title"
          :icon="entry.icon"
          :description="t(entry.action)"
          :note="t(failureTextKey(entry))"
          :clickable="false"
          :test-id="`unsent-entry-${entry.id}`"
        >
          <template #end>
            <ui-action-menu
              :label="t('unsent.entryActions')"
              :actions="entryActions"
              :test-id="`unsent-entry-${entry.id}-menu`"
              @select="key => selectAction(key, entry)"
            />
          </template>
        </ui-list-row>
      </ui-list-group>
      <ui-action-button
        tone="secondary"
        :label="t('unsent.retryAll')"
        :icon="icons.action.retry"
        block
        data-test="unsent-retry-all"
        @click="retryAll"
      />
    </template>
    <ui-empty-state
      v-else
      :title="t('unsent.emptyTitle')"
      :description="t('unsent.emptyDescription')"
      :icon="icons.status.positive"
      data-test="unsent-empty"
    />
  </ui-app-page>
</template>

<script>
import { computed, defineComponent, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  UiActionButton, UiActionMenu, UiAppPage, UiEmptyState, UiIconButton, UiListGroup, UiListRow, UiNoticeBanner, icons
} from '@schwarzentracker/ui-kit'
import { isSyncing } from '../offline/sync.js'
import { discardEntries, retryEntries } from '../offline/outbox.js'
import { failureTextKey, loadFailedEntries } from '../outbox/unsentEntries.js'

const groupByDomain = entries => entries.reduce((groups, entry) => {
  const group = groups.find(({ domain }) => domain === entry.domain)
  if (group) {
    group.entries.push(entry)
  } else {
    groups.push({ domain: entry.domain, entries: [entry] })
  }
  return groups
}, [])

export default defineComponent({
  name: 'UnsentEntriesPage',

  components: { UiActionButton, UiActionMenu, UiAppPage, UiEmptyState, UiIconButton, UiListGroup, UiListRow, UiNoticeBanner },

  setup () {
    const { t } = useI18n()
    const router = useRouter()
    const entries = ref([])

    const groups = computed(() => groupByDomain(entries.value))

    const entryActions = computed(() => [
      { key: 'retry', label: t('unsent.retry'), icon: icons.action.retry },
      { key: 'discard', label: t('unsent.discard'), icon: icons.action.discard, tone: 'negative' }
    ])

    const load = async () => {
      entries.value = await loadFailedEntries()
    }

    const removeEntry = (entry) => {
      entries.value.splice(entries.value.indexOf(entry), 1)
    }

    const selectAction = async (key, entry) => {
      await (key === 'retry' ? retryEntries([entry.id]) : discardEntries([entry.id]))
      removeEntry(entry)
    }

    const retryAll = async () => {
      await retryEntries(entries.value.map(({ id }) => id))
      entries.value.splice(0)
    }

    onMounted(load)

    // A sync run may mark entries failed again (or new ones)
    watch(isSyncing, (syncing) => {
      if (!syncing) {
        load()
      }
    })

    return { t, icons, router, entries, groups, entryActions, failureTextKey, selectAction, retryAll }
  }
})
</script>
