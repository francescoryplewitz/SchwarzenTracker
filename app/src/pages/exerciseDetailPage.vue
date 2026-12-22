<template>
  <ui-app-page
    v-if="exercise"
    :title="exercise.name"
    :subtitle="subtitle"
  >
    <template #start>
      <ui-icon-button
        :label="t('exercises.detail.back')"
        :icon="icons.navigation.back"
        data-test="exercise-back"
        @click="back"
      />
    </template>
    <template #actions>
      <ui-icon-button
        :label="t(exercise.isFavorite ? 'exercises.unfavorite' : 'exercises.favorite')"
        :icon="exercise.isFavorite ? icons.action.favorite : icons.action.favoriteOutline"
        :active="exercise.isFavorite"
        data-test="exercise-favorite"
        @click="setFavorite(exercise, !exercise.isFavorite)"
      />
      <ui-icon-button
        v-if="exercise.isSystem"
        :label="t('exercises.detail.copy')"
        :icon="icons.action.copy"
        data-test="exercise-copy"
        @click="copy"
      />
      <ui-action-menu
        v-else
        :label="t('exercises.detail.more')"
        :actions="[{ key: 'delete', label: t('exercises.detail.delete'), icon: icons.action.delete, tone: 'negative' }]"
        test-id="exercise-menu"
        @select="selectDelete"
      />
    </template>
    <ui-notice-banner
      v-if="inUseNotice"
      tone="warning"
      :title="t('unsent.reasons.EXERCISE_IN_USE')"
      data-test="exercise-in-use"
    />
    <ui-card
      :title="t('exercises.detail.muscleGroups')"
      test-id="exercise-muscles"
    >
      <template #badge>
        <ui-status-badge
          v-if="!exercise.isSystem"
          tone="info"
          :label="t('exercises.detail.own')"
          data-test="exercise-kind"
        />
      </template>
      <muscle-map
        :labels="muscleLabels(t)"
        :aria-label="t('exercises.detail.muscleMap')"
        :front-label="t('exercises.detail.front')"
        :back-label="t('exercises.detail.backSide')"
        :values="muscleValues"
        show-legend
      />
    </ui-card>
    <!-- New field states per exercise, e.g. after opening a copy -->
    <exercise-fields
      :key="`fields-${exercise.id}`"
      :exercise="exercise"
    />
    <exercise-execution
      :key="`execution-${exercise.id}`"
      :exercise="exercise"
    />
    <ui-list-group
      :caption="t('notes.section')"
      test-id="exercise-notes-section"
    >
      <ui-list-row
        v-if="latestNote"
        :label="noteDateText(latestNote.createdAt)"
        :description="latestNote.note"
        wrap
        :icon="icons.data.note"
        :clickable="false"
        test-id="exercise-latest-note"
      />
      <ui-list-row
        v-else
        :label="t('notes.empty')"
        :icon="icons.data.note"
        :clickable="false"
        test-id="exercise-notes-empty"
      />
      <ui-list-row
        :label="t(latestNote ? 'notes.all' : 'notes.add')"
        :icon="latestNote ? icons.data.list : icons.action.add"
        chevron
        test-id="exercise-notes-open"
        @click="notesOpen = true"
      />
    </ui-list-group>
    <ui-list-group v-if="trained">
      <ui-list-row
        :label="t('exercises.detail.progress')"
        :icon="icons.navigation.statistics"
        chevron
        test-id="exercise-progress"
        @click="openProgress"
      />
    </ui-list-group>
    <ui-list-group v-if="exercise.videoUrl">
      <ui-list-row
        :label="t('exercises.detail.video')"
        :icon="icons.action.play"
        test-id="exercise-video"
        @click="openVideo"
      >
        <template #end>
          <ui-icon :name="icons.action.external" />
        </template>
      </ui-list-row>
    </ui-list-group>
    <ui-confirm-dialog
      v-model="confirmOpen"
      :title="t('exercises.detail.deleteTitle')"
      :message="t('exercises.detail.deleteMessage', { name: exercise.name })"
      :confirm-label="t('exercises.detail.delete')"
      :cancel-label="t('exercises.detail.cancel')"
      :icon="icons.action.delete"
      @confirm="remove"
    />
    <exercise-notes-sheet
      v-model="notesOpen"
      :exercise="exercise"
    />
    <template #floating>
      <ui-action-bar />
    </template>
  </ui-app-page>
  <ui-app-page
    v-else-if="exercise === null"
    :title="t('exercises.title')"
  >
    <ui-empty-state
      :title="t('exercises.detail.missingTitle')"
      :description="t('exercises.detail.missingDescription')"
      :icon="icons.tracker.exercise"
      data-test="exercise-missing"
    >
      <template #action>
        <ui-action-button
          :label="t('exercises.detail.backToList')"
          tone="secondary"
          data-test="exercise-missing-back"
          @click="backToList"
        />
      </template>
    </ui-empty-state>
  </ui-app-page>
</template>

<script>
import { computed, defineComponent, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { UiActionBar, UiActionButton, UiActionMenu, UiAppPage, UiCard, UiConfirmDialog, UiEmptyState, UiIcon, UiIconButton, UiListGroup, UiListRow, UiNoticeBanner, UiStatusBadge, icons } from '@schwarzentracker/ui-kit'
import { copyExercise, deleteExercise, getExercise, setFavorite } from '../exercises/exerciseStore.js'
import { lastSyncedAt } from '../offline/sync.js'
import { planIdsUsingExercise } from '../plans/planStore.js'
import { trainedExerciseIds, workoutIdsUsingExercise } from '../workouts/workoutStore.js'
import ExerciseFields from '../components/exercises/exerciseFields.vue'
import ExerciseExecution from '../components/exercises/exerciseExecution.vue'
import ExerciseNotesSheet from '../components/exercises/exerciseNotesSheet.vue'
import { muscleLabels } from '../components/exercises/exerciseOptions.js'
import { noteDateText } from '../components/exercises/exerciseNoteDate.js'
import MuscleMap from '../components/display/muscleMap.vue'

export default defineComponent({
  name: 'ExerciseDetailPage',

  components: {
    UiActionBar,
    UiActionButton,
    UiActionMenu,
    UiAppPage,
    UiCard,
    UiConfirmDialog,
    UiEmptyState,
    UiIcon,
    UiIconButton,
    UiListGroup,
    UiListRow,
    MuscleMap,
    UiNoticeBanner,
    UiStatusBadge,
    ExerciseFields,
    ExerciseExecution,
    ExerciseNotesSheet
  },

  props: {
    id: { type: String, required: true }
  },

  setup (props) {
    const { t } = useI18n()
    const router = useRouter()
    // undefined while loading, null when the exercise is not stored (e.g. deleted)
    const exercise = ref(undefined)
    const source = ref(null)
    const confirmOpen = ref(false)
    const inUseNotice = ref(false)
    const notesOpen = ref(false)
    const trained = ref(false)

    let copying = false

    const load = async () => {
      exercise.value = await getExercise(props.id)
      source.value = exercise.value?.forkedFromId ? await getExercise(exercise.value.forkedFromId) : null
      trained.value = (await trainedExerciseIds()).includes(props.id)
    }

    // The copy opens on the same page
    watch(() => props.id, load, { immediate: true })
    // A sync only fills a page opened before the first pull; a shown record stays, so open sheets keep their input
    // (the device wins, the page loads fresh on every opening)
    watch(lastSyncedAt, () => {
      if (exercise.value == null) {
        load()
      }
    })

    const subtitle = computed(() => (source.value
      ? t('exercises.detail.copyOf', { name: source.value.name })
      : [t(`categories.${exercise.value.category}`), exercise.value.equipment && t(`equipment.${exercise.value.equipment}`)].filter(Boolean).join(' · ')))
    // Notes are stored newest first
    const latestNote = computed(() => exercise.value.notes[0])
    const muscleValues = computed(() => Object.fromEntries(exercise.value.muscleGroups.map(key => [key, 1])))

    // Replace keeps the deleted or missing exercise out of the history
    const backToList = () => router.replace('/exercises')

    const back = () => (router.options.history.state.back ? router.back() : backToList())

    // Replace, so "back" from the copy does not return to the original
    const copy = async () => {
      if (copying) {
        return
      }
      copying = true
      const created = await copyExercise(exercise.value)
      copying = false
      router.replace(`/exercises/${created.id}`)
    }

    // An exercise in an own plan (#13) or in the workout history (#19) is not deleted; checked on the tap, because plans
    // and workouts may have changed since the opening; the server also refuses it with EXERCISE_IN_USE
    const selectDelete = async () => {
      const inUse = (await planIdsUsingExercise(props.id)).length > 0 || (await workoutIdsUsingExercise(props.id)).length > 0
      inUseNotice.value = inUse
      confirmOpen.value = !inUse
    }

    const remove = async () => {
      await deleteExercise(exercise.value)
      backToList()
    }

    const openProgress = () => router.push({ path: '/statistics', query: { exercise: props.id } })

    const openVideo = () => window.open(exercise.value.videoUrl, '_blank')

    return { t, icons, exercise, confirmOpen, inUseNotice, notesOpen, trained, openProgress, subtitle, latestNote, muscleValues, noteDateText, muscleLabels, back, backToList, copy, selectDelete, remove, openVideo, setFavorite }
  }
})
</script>
