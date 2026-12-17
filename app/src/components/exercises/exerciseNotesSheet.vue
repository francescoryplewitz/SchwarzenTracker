<template>
  <ui-sheet
    :model-value="modelValue"
    :title="t('notes.title', { exercise: exercise.name })"
    :subtitle="t('notes.subtitle')"
    :close-label="t('notes.close')"
    :before-close="saveBeforeClose"
    test-id="exercise-notes"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <ui-text-input
      v-model="draft"
      autogrow
      :label="editingNote ? t('notes.edit') : t('notes.add')"
      :placeholder="t('notes.placeholder')"
      test-id="exercise-notes-input"
      @commit="save"
    />
    <ui-list-group
      v-if="exercise.notes.length > 0"
      class="ui-mt-large"
      :caption="t('notes.history', exercise.notes.length)"
    >
      <ui-list-row
        v-for="note in exercise.notes"
        :key="note.id"
        :label="noteDateText(note.createdAt)"
        :description="note.note"
        wrap
        :icon="icons.data.note"
        :clickable="false"
        :test-id="`exercise-note-${note.id}`"
      >
        <template #end>
          <ui-action-menu
            :label="t('notes.more')"
            :actions="menuActions"
            :test-id="`exercise-note-${note.id}-menu`"
            @select="selectAction(note, $event)"
          />
        </template>
      </ui-list-row>
    </ui-list-group>
  </ui-sheet>
  <ui-confirm-dialog
    v-model="deleteOpen"
    :title="t('notes.deleteTitle')"
    :message="t('notes.deleteMessage')"
    :confirm-label="t('notes.deleteAction')"
    :cancel-label="t('notes.cancel')"
    :icon="icons.action.delete"
    test-id="exercise-note-delete"
    @confirm="remove"
  />
</template>

<script>
import { defineComponent, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiActionMenu, UiConfirmDialog, UiListGroup, UiListRow, UiSheet, UiTextInput, icons } from '@schwarzentracker/ui-kit'
import { addExerciseNote, deleteExerciseNote, patchExerciseNote } from '../../exercises/exerciseStore.js'
import { noteDateText } from './exerciseNoteDate.js'

// The store deletes the stored note, the shown list of the exercise drops it here
const removeFromList = (notes, note) => notes.splice(notes.indexOf(note), 1)

// Notes of an exercise (workout and exercise detail): add, history newest first, edit and delete.
// The text field adds a note, or edits the note chosen with "Bearbeiten"; it saves on commit and when the sheet closes.
export default defineComponent({
  name: 'ExerciseNotesSheet',

  components: { UiActionMenu, UiConfirmDialog, UiListGroup, UiListRow, UiSheet, UiTextInput },

  props: {
    modelValue: { type: Boolean, required: true },
    // Exercise record with its notes (exerciseStore), mutated directly
    exercise: { type: Object, required: true }
  },

  emits: ['update:modelValue'],

  setup (props) {
    const { t } = useI18n()
    const draft = ref('')
    const editingNote = ref(null)
    const deleteOpen = ref(false)
    let deletingNote = null

    const menuActions = [
      { key: 'edit', label: t('notes.editAction'), icon: icons.action.edit },
      { key: 'delete', label: t('notes.deleteAction'), icon: icons.action.delete, tone: 'negative' }
    ]

    // An empty text saves nothing (an edited note keeps its text)
    const save = async () => {
      const text = draft.value.trim()
      const note = editingNote.value
      draft.value = ''
      editingNote.value = null
      if (text === '') {
        return
      }
      if (note == null) {
        await addExerciseNote(props.exercise, text)
      } else if (text !== note.note) {
        await patchExerciseNote(note, text)
      }
    }

    const saveBeforeClose = async () => {
      await save()
      return true
    }

    // A started text is saved before another note is edited
    const selectAction = async (note, key) => {
      if (key === 'edit') {
        await save()
        editingNote.value = note
        draft.value = note.note
        return
      }
      deletingNote = note
      deleteOpen.value = true
    }

    // Deleting the note in edit ends the edit, so no patch follows the delete
    const remove = async () => {
      if (editingNote.value === deletingNote) {
        editingNote.value = null
        draft.value = ''
      }
      await deleteExerciseNote(deletingNote)
      removeFromList(props.exercise.notes, deletingNote)
    }

    return { t, icons, draft, editingNote, deleteOpen, menuActions, save, saveBeforeClose, selectAction, remove, noteDateText }
  }
})
</script>
