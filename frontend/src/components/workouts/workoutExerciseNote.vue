<template>
  <div class='exercise-note'>
    <div v-if='note' class='note-preview' data-test='exercise-note-preview'>
      <div class='note-label'>{{ $t('workouts.notes.label') }}</div>
      <div v-if='noteCreatedAt' class='note-meta'>
        {{ formatGermanDate(noteCreatedAt) }} • {{ formatDaysAgo(noteCreatedAt) }}
      </div>
      <div class='note-text'>{{ note }}</div>
    </div>

    <div class='actions-row'>
      <button class='note-btn' data-test='exercise-note-btn' @click='openAddDialog'>
        <q-icon name='mdi-note-plus-outline' size='16px' />
        <span>{{ $t('workouts.notes.add') }}</span>
      </button>

      <button
        v-if='showHistoryButton'
        class='history-btn'
        data-test='exercise-note-history-btn'
        @click='openHistoryDialog'
      >
        <q-icon name='mdi-history' size='16px' />
        <span>{{ $t('workouts.notes.history') }}</span>
      </button>
    </div>

    <q-dialog v-model='showAddDialog' class='note-dialog' @hide='onAddDialogHide'>
      <div class='dialog-card glass-card'>
        <div class='dialog-header'>
          <h3 class='dialog-title'>{{ $t('workouts.notes.addTitle') }}</h3>
          <button class='close-btn' data-test='exercise-note-close' @click='closeAddDialog'>
            <q-icon name='mdi-close' size='18px' />
          </button>
        </div>

        <q-input
          v-model='newNoteText'
          type='textarea'
          autogrow
          dense
          class='note-input'
          :placeholder="$t('workouts.notes.placeholder')"
          data-test='exercise-note-input'
        />

        <div class='dialog-footer'>
          <div v-if='addStatusText' class='status-text' data-test='exercise-note-status'>
            {{ addStatusText }}
          </div>
          <div v-else class='status-spacer' />

          <button class='done-btn' data-test='exercise-note-save' @click='saveNewNote'>
            {{ $t('workouts.notes.save') }}
          </button>
        </div>
      </div>
    </q-dialog>

    <q-dialog v-model='showHistoryDialog' class='history-dialog' @hide='onHistoryDialogHide'>
      <div class='history-dialog-card glass-card'>
        <div class='dialog-header'>
          <h3 class='dialog-title'>{{ $t('workouts.notes.historyTitle') }}</h3>
          <button class='close-btn' data-test='exercise-note-history-close' @click='closeHistoryDialog'>
            <q-icon name='mdi-close' size='18px' />
          </button>
        </div>

        <div class='history-list'>
          <div v-for='item in history' :key='item.id' class='history-item'>
            <button
              v-if='editingNoteId !== item.id'
              class='history-edit-icon'
              data-test='exercise-note-history-edit'
              @click='startEditingHistoryNote(item)'
            >
              <q-icon name='mdi-pencil-outline' size='14px' />
            </button>

            <div class='history-meta'>
              {{ formatGermanDate(item.createdAt) }} • {{ formatDaysAgo(item.createdAt) }}
            </div>

            <div v-if='editingNoteId === item.id'>
              <q-input
                v-model='editNoteText'
                type='textarea'
                autogrow
                dense
                class='note-input'
                :placeholder="$t('workouts.notes.placeholder')"
                data-test='exercise-note-history-input'
              />
              <div class='history-edit-actions'>
                <button class='subtle-btn' data-test='exercise-note-history-cancel' @click='cancelHistoryEdit'>
                  {{ $t('workouts.notes.cancel') }}
                </button>
                <button class='done-btn' data-test='exercise-note-history-save' @click='saveHistoryNote'>
                  {{ $t('workouts.notes.save') }}
                </button>
              </div>
            </div>

            <div v-else>
              <div class='history-text' data-test='exercise-note-history-text'>
                {{ item.note }}
              </div>
            </div>
          </div>
        </div>

        <div class='dialog-footer'>
          <div v-if='historyStatusText' class='status-text'>
            {{ historyStatusText }}
          </div>
          <div v-else class='status-spacer' />
        </div>
      </div>
    </q-dialog>
  </div>
</template>

<script>
import { defineComponent, ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { api } from 'boot/axios'

const germanDateFormatter = new Intl.DateTimeFormat('de-DE', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit'
})

export default defineComponent({
  name: 'WorkoutExerciseNote',

  props: {
    exerciseId: { type: String, required: true },
    note: { type: String, default: null },
    noteCreatedAt: { type: String, default: null }
  },

  emits: ['saved'],

  setup(props, { emit }) {
    const { t } = useI18n({ useScope: 'global' })

    const history = ref([])

    const showAddDialog = ref(false)
    const newNoteText = ref('')
    const addSaving = ref(false)
    const addSaveError = ref(false)

    const showHistoryDialog = ref(false)
    const historyLoaded = ref(false)
    const editingNoteId = ref(null)
    const editNoteText = ref('')
    const historySaving = ref(false)
    const historySaveError = ref(false)

    const addStatusText = computed(() => {
      if (addSaveError.value) return t('workouts.notes.error')
      if (addSaving.value) return t('workouts.notes.saving')
      return ''
    })

    const historyStatusText = computed(() => {
      if (historySaveError.value) return t('workouts.notes.error')
      if (historySaving.value) return t('workouts.notes.saving')
      return ''
    })

    const showHistoryButton = computed(() => Boolean(props.note || history.value.length))

    const loadHistory = async () => {
      const { data } = await api.get(`/api/exercises/${props.exerciseId}/note-history`)
      history.value = data.notes
    }

    const openAddDialog = () => {
      newNoteText.value = ''
      addSaveError.value = false
      showAddDialog.value = true
    }

    const closeAddDialog = () => {
      showAddDialog.value = false
    }

    const onAddDialogHide = () => {
      newNoteText.value = ''
      addSaveError.value = false
      addSaving.value = false
    }

    const saveNewNote = async () => {
      if (addSaving.value) return

      addSaving.value = true
      addSaveError.value = false

      try {
        const { data } = await api.post(`/api/exercises/${props.exerciseId}/note`, {
          note: newNoteText.value
        })

        history.value.unshift(data.note)
        historyLoaded.value = true
        emit('saved', {
          note: data.latestNote,
          createdAt: data.latestNoteCreatedAt
        })
        showAddDialog.value = false
      } catch {
        addSaveError.value = true
      } finally {
        addSaving.value = false
      }
    }

    const openHistoryDialog = async () => {
      if (!historyLoaded.value) {
        await loadHistory()
        historyLoaded.value = true
      }
      showHistoryDialog.value = true
    }

    const closeHistoryDialog = () => {
      showHistoryDialog.value = false
    }

    const onHistoryDialogHide = () => {
      editingNoteId.value = null
      editNoteText.value = ''
      historySaveError.value = false
      historySaving.value = false
    }

    const startEditingHistoryNote = (noteItem) => {
      editingNoteId.value = noteItem.id
      editNoteText.value = noteItem.note
      historySaveError.value = false
    }

    const cancelHistoryEdit = () => {
      editingNoteId.value = null
      editNoteText.value = ''
      historySaveError.value = false
    }

    const saveHistoryNote = async () => {
      if (historySaving.value) return

      historySaving.value = true
      historySaveError.value = false

      try {
        const { data } = await api.patch(`/api/exercises/${props.exerciseId}/note/${editingNoteId.value}`, {
          note: editNoteText.value
        })

        const index = history.value.findIndex(noteItem => noteItem.id === editingNoteId.value)
        history.value[index] = data.note
        editingNoteId.value = null

        if (data.latestNote) {
          emit('saved', {
            note: data.latestNote,
            createdAt: data.latestNoteCreatedAt
          })
        }
      } catch {
        historySaveError.value = true
      } finally {
        historySaving.value = false
      }
    }

    const getDaysAgo = (date) => {
      const msPerDay = 24 * 60 * 60 * 1000
      return Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / msPerDay))
    }

    const formatGermanDate = (date) => germanDateFormatter.format(new Date(date))

    const formatDaysAgo = (date) => t('workouts.notes.daysAgo', { days: getDaysAgo(date) })

    return {
      history,
      showHistoryButton,
      showAddDialog,
      newNoteText,
      addStatusText,
      openAddDialog,
      closeAddDialog,
      onAddDialogHide,
      saveNewNote,
      showHistoryDialog,
      historyStatusText,
      openHistoryDialog,
      closeHistoryDialog,
      onHistoryDialogHide,
      editingNoteId,
      editNoteText,
      startEditingHistoryNote,
      cancelHistoryEdit,
      saveHistoryNote,
      formatGermanDate,
      formatDaysAgo
    }
  }
})
</script>

<style scoped>
.exercise-note {
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.note-preview {
  padding: 10px 12px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
}

.note-label {
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: rgba(255, 255, 255, 0.35);
  margin-bottom: 6px;
}

.note-meta {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.45);
  margin-bottom: 6px;
}

.note-text {
  color: rgba(255, 255, 255, 0.85);
  font-size: 13px;
  line-height: 1.35;
  white-space: pre-wrap;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.actions-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.note-btn,
.history-btn,
.subtle-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  transition: all 0.2s ease;
}

.note-btn {
  background: rgba(0, 255, 194, 0.08);
  border: 1px solid rgba(0, 255, 194, 0.18);
  color: #00ffc2;
}

.note-btn:hover {
  background: rgba(0, 255, 194, 0.14);
  border-color: rgba(0, 255, 194, 0.28);
}

.history-btn,
.subtle-btn {
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: rgba(255, 255, 255, 0.82);
}

.history-btn:hover,
.subtle-btn:hover {
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(255, 255, 255, 0.24);
}

.dialog-card {
  padding: 18px;
  width: min(92vw, 420px);
}

.history-dialog-card {
  padding: 18px;
  width: min(94vw, 640px);
  max-height: 86vh;
  display: flex;
  flex-direction: column;
}

.dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.dialog-title {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: white;
}

.close-btn {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.04);
  color: rgba(255, 255, 255, 0.7);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.close-btn:hover {
  background: rgba(255, 255, 255, 0.08);
  color: white;
}

.note-input {
  margin-top: 4px;
}

.note-input :deep(textarea) {
  color: rgba(255, 255, 255, 0.9);
}

.note-input :deep(.q-field__control) {
  border-radius: 12px;
}

.history-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow-y: auto;
  padding-right: 4px;
}

.history-item {
  position: relative;
  padding: 10px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.02);
}

.history-edit-icon {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 24px;
  height: 24px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.04);
  color: rgba(255, 255, 255, 0.72);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.history-edit-icon:hover {
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(255, 255, 255, 0.24);
  color: rgba(255, 255, 255, 0.9);
}

.history-meta {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.45);
  margin-bottom: 6px;
  padding-right: 28px;
}

.history-text {
  color: rgba(255, 255, 255, 0.85);
  font-size: 13px;
  line-height: 1.45;
  white-space: pre-wrap;
}

.history-edit-actions {
  margin-top: 10px;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 12px;
}

.status-text {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.5);
}

.status-spacer {
  flex: 1;
}

.done-btn {
  padding: 10px 14px;
  border-radius: 10px;
  cursor: pointer;
  background: #00ffc2;
  border: none;
  color: #040d16;
  font-weight: 700;
  font-size: 13px;
}

.done-btn:hover {
  background: #00e6af;
}
</style>
