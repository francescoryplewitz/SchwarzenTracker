export default {
  nav: {
    training: 'Training',
    plans: 'Plans',
    exercises: 'Exercises',
    statistics: 'Statistics',
    profile: 'Profile'
  },
  frame: {
    menu: 'Open menu',
    menuTitle: 'Menu',
    closeMenu: 'Close menu',
    offline: 'Offline',
    syncing: 'Updating …'
  },
  update: {
    pageTitle: 'New version',
    title: 'Please update the app',
    description: 'This version is no longer supported. Install the new version to continue.'
  },
  login: {
    title: 'Sign in',
    subtitle: 'Choose a development user.',
    loading: 'Loading users',
    emptyTitle: 'No users found',
    emptyDescription: 'The server has no development users yet.',
    loadFailed: 'The users could not be loaded.',
    loginFailed: 'Signing in did not work.',
    retry: 'Try again'
  },
  profile: {
    title: 'Profile',
    language: 'Language',
    languages: {
      de: 'Deutsch',
      en: 'English'
    },
    localeFailed: 'The language could not be saved.',
    logout: 'Sign out',
    logoutFailed: 'Signing out did not work.'
  },
  logout: {
    confirmTitle: 'Sign out?',
    confirmMessage: 'Some changes have not been sent yet. If you sign out now, they will be lost.',
    confirm: 'Sign out',
    cancel: 'Cancel'
  },
  unsent: {
    menu: 'Not sent',
    title: 'Not sent',
    subtitle: 'The server rejected one change | The server rejected {count} changes',
    back: 'Back',
    notice: {
      title: 'One change not sent | {count} changes not sent',
      description: 'The server rejected it. Check it before you continue. | The server rejected them. Check them before you continue.',
      show: 'Show'
    },
    discardHint: {
      title: 'Discarding restores the server state',
      description: 'With the next sync your change is replaced by the state from the server.'
    },
    entryActions: 'Actions',
    retry: 'Send again',
    discard: 'Discard',
    retryAll: 'Send all again',
    emptyTitle: 'No rejected changes',
    emptyDescription: 'Changes the server rejected appear here.',
    domains: {
      exercises: 'Exercises'
    },
    actions: {
      exerciseCreate: 'Exercise created',
      exercisePatch: 'Exercise changed',
      exerciseDelete: 'Exercise deleted',
      exerciseFavoritePatch: 'Favorite changed'
    },
    reasons: {
      EXERCISE_IN_USE: 'The exercise is used in a training plan.',
      422: 'The input was rejected.',
      403: 'You are not allowed to do this.',
      404: 'The entry no longer exists.',
      unknown: 'The change could not be processed.',
      generic: 'The server rejected the change.'
    }
  },
  placeholder: {
    comingSoon: 'Coming soon',
    training: {
      title: 'Training',
      description: 'You will start your training here soon.'
    },
    plans: {
      title: 'Plans',
      description: 'You will manage your training plans here soon.'
    },
    statistics: {
      title: 'Statistics',
      description: 'You will see your progress here soon.'
    }
  },
  exercises: {
    title: 'Exercises',
    count: '{shown} of {total} exercises',
    search: 'Search exercises',
    close: 'Close',
    own: 'Own',
    unsent: 'Not sent',
    favorite: 'Mark as favorite',
    unfavorite: 'Remove favorite',
    noOptions: 'No entries',
    emptyTitle: 'No exercises yet',
    emptyDescription: 'Create your first exercise.',
    noResultsTitle: 'No matches',
    noResultsDescription: 'No exercise matches your search and filters.',
    filters: {
      title: 'Filter',
      muscleGroups: 'Muscle group',
      equipment: 'Equipment',
      category: 'Category',
      onlyFavorites: 'Favorites only',
      onlyOwn: 'Own exercises only',
      favoritesChip: 'Favorites',
      ownChip: 'Own',
      remove: 'Remove filter {filter}',
      reset: 'Reset',
      resetAll: 'Reset filters'
    },
    create: {
      title: 'Create exercise',
      name: 'Name',
      category: 'Category',
      submit: 'Create',
      nameRequired: 'Please enter a name.',
      categoryRequired: 'Please choose a category.'
    },
    detail: {
      back: 'Back',
      copy: 'Create own copy',
      copyOf: 'Copy of {name}',
      more: 'More actions',
      delete: 'Delete',
      deleteTitle: 'Delete exercise?',
      deleteMessage: '“{name}” will be deleted. You cannot undo this.',
      cancel: 'Cancel',
      system: 'System exercise',
      own: 'Own exercise',
      muscleMap: 'Trained muscle groups',
      front: 'Front',
      backSide: 'Back',
      details: 'Details',
      general: 'General',
      name: 'Name',
      category: 'Category',
      muscleGroups: 'Muscle groups',
      equipment: 'Equipment',
      noEquipment: 'None',
      rest: 'Recommended rest',
      restValue: '{time} min',
      seconds: 'Seconds',
      done: 'Done',
      directInput: 'Enter a value directly',
      videoUrl: 'Video URL',
      videoUrlInvalid: 'Please enter an address starting with http:// or https://.',
      notSet: '–',
      execution: 'Execution',
      editExecution: 'Edit',
      executionEmpty: 'No steps described yet',
      executionHint: 'One step per line',
      video: 'Watch video',
      missingTitle: 'Exercise not found',
      missingDescription: 'The exercise was deleted or no longer exists.',
      backToList: 'To the exercise list'
    }
  },
  muscleGroups: {
    CHEST: 'Chest',
    BACK: 'Back',
    SHOULDERS: 'Shoulders',
    BICEPS: 'Biceps',
    TRICEPS: 'Triceps',
    FOREARMS: 'Forearms',
    ABS: 'Abs',
    OBLIQUES: 'Obliques',
    QUADS: 'Quads',
    HAMSTRINGS: 'Hamstrings',
    GLUTES: 'Glutes',
    CALVES: 'Calves'
  },
  equipment: {
    BARBELL: 'Barbell',
    DUMBBELL: 'Dumbbell',
    MACHINE: 'Machine',
    CABLE: 'Cable',
    BODYWEIGHT: 'Bodyweight',
    KETTLEBELL: 'Kettlebell',
    BAND: 'Resistance band',
    OTHER: 'Other'
  },
  categories: {
    COMPOUND: 'Compound',
    ISOLATION: 'Isolation',
    CARDIO: 'Cardio',
    STRETCHING: 'Stretching'
  },
  errors: {
    AUTHENTICATION_REQUIRED: 'Please sign in.',
    FORBIDDEN: 'You do not have permission for this.',
    NOT_FOUND: 'The entry was not found.',
    INVALID_REQUEST: 'The request is invalid.',
    VALIDATION_FAILED: 'Please check your input.',
    CONFLICT: 'The entry was changed in the meantime.',
    RATE_LIMITED: 'Too many requests. Please try again shortly.',
    INTERNAL_ERROR: 'An error occurred on the server.',
    APP_CONTRACT_REQUIRED: 'The app could not identify itself to the server.',
    APP_CONTRACT_UNSUPPORTED: 'Please update the app.',
    NETWORK: 'No connection to the server.',
    generic: 'Something went wrong. Please try again.'
  }
}
