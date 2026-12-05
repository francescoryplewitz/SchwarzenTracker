// Commits every open field before leaving a page or sheet; resolves false while errors remain.
export function useDirtyGuard ({ fieldPatch, onBlocked = () => {} }) {
  const commitBeforeLeave = async () => {
    await fieldPatch.commitDirtyFields()
    if (!fieldPatch.hasErrors.value) {
      return true
    }
    onBlocked(fieldPatch.errorMessages.value)
    return false
  }

  return { commitBeforeLeave }
}
