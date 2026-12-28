<template>
  <header class="account-menu-header">
    <div class="account-menu-header__identity">
      <button
        type="button"
        class="account-menu-header__photo"
        :aria-label="profilePhoto ? t('profile.photoChange') : t('profile.photoAdd')"
        :disabled="busy"
        data-test="account-photo"
        @click="openPhoto"
      >
        <img
          v-if="profilePhoto"
          class="account-menu-header__image"
          :src="profilePhoto"
          alt=""
          data-test="account-photo-image"
        >
        <span
          v-else-if="initials"
          data-test="account-photo-initials"
        >{{ initials }}</span>
        <q-icon
          v-else
          :name="icons.navigation.profileOutline"
          data-test="account-photo-icon"
        />
        <span class="account-menu-header__badge">
          <q-icon :name="icons.action.camera" />
        </span>
      </button>
      <div class="account-menu-header__text">
        <h2
          class="account-menu-header__name"
          data-test="account-name"
        >
          {{ name || t('profile.account') }}
        </h2>
        <p
          class="account-menu-header__email"
          data-test="account-email"
        >
          {{ currentUser.email }}
        </p>
      </div>
    </div>
    <input
      ref="fileInput"
      type="file"
      accept="image/*"
      hidden
      data-test="account-photo-input"
      @change="choosePhoto"
    >
    <ui-notice-banner
      v-if="photoError"
      tone="negative"
      :title="t('profile.photoFailed')"
      :description="photoError"
      data-test="account-photo-error"
    />
    <dl class="account-menu-header__counts ui-group">
      <div>
        <dd
          class="account-menu-header__count ui-num"
          data-test="account-workouts-total"
        >
          {{ counts.total }}
        </dd>
        <dt>{{ t('profile.workoutsTotal') }}</dt>
      </div>
      <div>
        <dd
          class="account-menu-header__count ui-num"
          data-test="account-workouts-month"
        >
          {{ counts.recent }}
        </dd>
        <dt>{{ t('profile.workoutsMonth') }}</dt>
      </div>
    </dl>

    <ui-sheet
      v-model="photoOpen"
      :title="t('profile.photoTitle')"
      :close-label="t('profile.close')"
      test-id="account-photo-sheet"
    >
      <ui-list-group>
        <ui-list-row
          :label="t('profile.photoChoose')"
          :icon="icons.action.camera"
          test-id="account-photo-choose"
          @click="pickFile"
        />
        <ui-list-row
          :label="t('profile.photoRemove')"
          :icon="icons.action.delete"
          icon-tone="negative"
          test-id="account-photo-remove"
          @click="removePhoto"
        />
      </ui-list-group>
    </ui-sheet>
  </header>
</template>

<script>
import { computed, defineComponent, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiListGroup, UiListRow, UiNoticeBanner, UiSheet, icons } from '@schwarzentracker/ui-kit'
import { errorText } from '../../api/errorText.js'
import { lastSyncedAt } from '../../offline/sync.js'
import { currentUser, fullName } from '../../session/currentUser.js'
import { UnreadableImageError, profilePhoto, removeProfilePhoto, saveProfilePhoto } from '../../session/profilePhoto.js'
import { finishedWorkoutCounts } from '../../workouts/workoutStore.js'

// Picture, name, email and workout counts at the top of the account menu; tapping the picture changes it
export default defineComponent({
  name: 'AccountMenuHeader',

  components: { UiListGroup, UiListRow, UiNoticeBanner, UiSheet },

  props: {
    // The counts are read again with every opening
    open: { type: Boolean, required: true }
  },

  setup (props) {
    const { t } = useI18n()

    const name = computed(() => fullName(currentUser.value))
    const initials = computed(() => [currentUser.value.firstName, currentUser.value.lastName]
      .filter(Boolean).map(part => part[0].toUpperCase()).join(''))

    const counts = ref({ total: 0, recent: 0 })
    watch([() => props.open, lastSyncedAt], async () => {
      const now = new Date()
      counts.value = await finishedWorkoutCounts(new Date(now.getFullYear(), now.getMonth(), 1).toISOString())
    }, { immediate: true })

    const fileInput = useTemplateRef('fileInput')
    const photoOpen = ref(false)
    const photoError = ref(null)
    const busy = ref(false)
    watch(() => props.open, () => { photoError.value = null })

    const pickFile = () => {
      photoOpen.value = false
      fileInput.value.click()
    }

    const openPhoto = () => {
      photoError.value = null
      if (profilePhoto.value) {
        photoOpen.value = true
      } else {
        pickFile()
      }
    }

    const changePhoto = async (change) => {
      busy.value = true
      try {
        await change()
      } catch (error) {
        photoError.value = error instanceof UnreadableImageError ? t('profile.photoUnreadable') : errorText(error)
      } finally {
        busy.value = false
      }
    }

    const choosePhoto = async (event) => {
      const [file] = event.target.files
      await changePhoto(() => saveProfilePhoto(file))
      // Choosing the same file again fires a change event only from an empty input
      fileInput.value.value = ''
    }

    const removePhoto = () => {
      photoOpen.value = false
      return changePhoto(removeProfilePhoto)
    }

    return {
      t, icons, currentUser, name, initials, profilePhoto, counts, photoOpen, photoError, busy, openPhoto, pickFile, choosePhoto, removePhoto
    }
  }
})
</script>

<style lang="scss">
.account-menu-header {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-large);
}

.account-menu-header__identity {
  display: flex;
  align-items: center;
  gap: var(--ui-space-large);
}

.account-menu-header__photo {
  position: relative;
  display: grid;
  flex: none;
  place-items: center;
  width: 72px;
  height: 72px;
  padding: 0;
  border: 0;
  border-radius: var(--ui-radius-round);
  background: var(--ui-group);
  box-shadow: inset 0 0 0 1px var(--ui-line);
  color: var(--ui-text);
  font: var(--ui-weight-medium) var(--ui-font-title) var(--ui-font-family);
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
  }

  &:focus-visible {
    outline: 2px solid var(--ui-accent);
    outline-offset: 2px;
  }

  > .q-icon {
    font-size: 36px;
  }
}

.account-menu-header__image {
  width: 100%;
  height: 100%;
  border-radius: inherit;
  object-fit: cover;
}

.account-menu-header__badge {
  position: absolute;
  right: -2px;
  bottom: -2px;
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: var(--ui-radius-round);
  background: var(--ui-primary-bg);
  color: var(--ui-primary-on);
  font-size: 15px;
}

.account-menu-header__text {
  min-width: 0;
}

.account-menu-header__name {
  margin: 0;
  font-size: var(--ui-font-text);
  font-weight: var(--ui-weight-medium);
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.account-menu-header__email {
  margin: 0;
  overflow: hidden;
  color: var(--ui-text-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.account-menu-header__counts {
  display: flex;
  margin: 0;
  color: var(--ui-text-muted);

  > div {
    flex: 1;
    padding: var(--ui-space-large);
  }

  > div + div {
    box-shadow: inset 0.5px 0 0 var(--ui-divider);
  }
}

.account-menu-header__count {
  margin: 0;
  color: var(--ui-text);
  font-size: var(--ui-font-title);
  font-weight: var(--ui-weight-medium);
  line-height: 1.2;
}
</style>
