import workoutTexts from './workoutEn.js'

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
      exercises: 'Exercises',
      plans: 'Plans',
      workouts: 'Training'
    },
    actions: {
      exerciseCreate: 'Exercise created',
      exercisePatch: 'Exercise changed',
      exerciseDelete: 'Exercise deleted',
      exerciseFavoritePatch: 'Favorite changed',
      exerciseFeedbackPatch: 'Feedback changed',
      exerciseNoteCreate: 'Note added',
      exerciseNotePatch: 'Note changed',
      exerciseNoteDelete: 'Note deleted',
      planCreate: 'Plan created',
      planPatch: 'Plan changed',
      planDelete: 'Plan deleted',
      planFavoritePatch: 'Favorite changed',
      planOrderPatch: 'Order changed',
      planExerciseCreate: 'Exercise added',
      planExercisePatch: 'Targets changed',
      planExerciseDelete: 'Exercise removed',
      workoutCreate: 'Workout started',
      workoutPatch: 'Workout changed',
      workoutDelete: 'Workout deleted',
      workoutSetPatch: 'Set changed'
    },
    titles: {
      workoutSet: '{exercise} · Set {number}'
    },
    reasons: {
      EXERCISE_IN_USE: 'The exercise is used in a plan or in your workout history.',
      422: 'The input was rejected.',
      403: 'You are not allowed to do this.',
      404: 'The entry no longer exists.',
      unknown: 'The change could not be processed.',
      generic: 'The server rejected the change.'
    }
  },
  placeholder: {
    comingSoon: 'Coming soon',
    statistics: {
      title: 'Statistics',
      description: 'You will see your progress here soon.'
    }
  },
  training: {
    title: 'Training',
    count: '{n} workout | {n} workouts',
    start: 'Start workout',
    startPlan: 'Start {name}',
    startFromPlan: 'Start workout',
    quickStart: 'Quick start',
    lastUsed: 'Last: {date}',
    lastUsedDay: 'Last: {day} on {date}',
    active: {
      running: 'Running',
      paused: 'Paused',
      started: 'started {time}',
      sets: 'sets',
      next: 'Up next: {exercise} · set {number} of {total}',
      pausedSince: 'Clock stopped since {time}',
      resume: 'Resume'
    },
    history: {
      title: 'History',
      all: 'All',
      completed: 'Completed',
      abandoned: 'Abandoned',
      unsent: 'Not sent',
      thisWeek: 'This week',
      lastWeek: 'Last week',
      month: '{month} · {n} workout | {month} · {n} workouts',
      today: 'Today',
      yesterday: 'Yesterday',
      minutes: '{n} min',
      hours: '{time} h',
      sets: '{done}/{total} sets',
      noResultsTitle: 'No workouts',
      noResultsDescription: 'There are no workouts for this filter yet.'
    },
    empty: {
      title: 'No workouts yet',
      description: 'Start your first workout with a plan. Your history will show up here.'
    },
    startSheet: {
      title: 'Start workout',
      close: 'Close',
      plans: 'Plan',
      day: 'Day',
      suggested: '{day} · Suggested',
      submit: 'Start',
      runningTitle: 'A workout is already running',
      runningDescription: '“{name}” is still running. Resume it or finish it before you start a new one.',
      resume: 'Resume'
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
  plans: {
    title: 'Plans',
    count: '{shown} of {total} plans',
    search: 'Search plans',
    close: 'Close',
    done: 'Done',
    undo: 'Undo',
    own: 'Own',
    system: 'System',
    unsent: 'Not sent',
    favorite: 'Mark as favorite',
    unfavorite: 'Remove favorite',
    noOptions: 'No entries',
    exerciseCount: 'No exercises | One exercise | {count} exercises',
    duration: 'approx. {minutes} min',
    emptyTitle: 'No plans yet',
    emptyDescription: 'Create your first plan.',
    noResultsTitle: 'No matches',
    noResultsDescription: 'No plan matches your search and filters.',
    filters: {
      title: 'Filter',
      muscleGroups: 'Muscle group',
      onlyFavorites: 'Favorites only',
      onlyOwn: 'Own plans only',
      onlySystem: 'System plans only',
      favoritesChip: 'Favorites',
      ownChip: 'Own',
      systemChip: 'System',
      remove: 'Remove filter {filter}',
      reset: 'Reset',
      resetAll: 'Reset filters'
    },
    create: {
      title: 'Create plan',
      name: 'Name',
      submit: 'Create',
      nameRequired: 'Please enter a name.'
    },
    detail: {
      back: 'Back',
      more: 'More actions',
      copy: 'Copy',
      copySystem: 'Create own copy',
      copyName: '{name} (Copy)',
      sort: 'Reorder',
      delete: 'Delete',
      deleteTitle: 'Delete plan?',
      deleteMessage: '“{name}” will be deleted. Your training history is kept.',
      cancel: 'Cancel',
      system: 'System plan',
      own: 'Own plan',
      totalSets: 'No sets | One set | {count} sets',
      muscleMap: 'Trained muscle groups',
      front: 'Front',
      backSide: 'Back',
      setsPerMuscle: 'Sets per muscle group',
      setsUnit: 'sets',
      untrained: 'Not trained',
      general: 'General',
      name: 'Name',
      description: 'Description',
      notSet: '–',
      duration: 'Estimated duration',
      durationFormula: '{count} sets × 45 s + rests',
      exercises: 'Exercises · no entries | Exercises · one entry | Exercises · {count} entries',
      addExercise: 'Add exercise',
      note: 'With note',
      missingTitle: 'Plan not found',
      missingDescription: 'The plan was deleted or no longer exists.',
      backToList: 'To the plan list'
    },
    targets: {
      reps: '{sets} × {reps}',
      weight: '{weight} kg',
      rest: '{time} rest'
    },
    picker: {
      title: 'Add exercise',
      search: 'Search exercises',
      emptyTitle: 'No matches',
      emptyDescription: 'No exercise matches your search.'
    },
    order: {
      title: 'Order',
      caption: 'No exercises | One exercise | {count} exercises',
      handle: 'Drag to reorder',
      moved: '{name} moved to position {position}'
    },
    exercise: {
      targets: 'Targets',
      sets: 'Sets',
      reps: 'Repetitions',
      repsUnit: 'reps',
      repsHint: 'Min never exceeds max. For a fixed number set both to the same value.',
      min: 'Min',
      max: 'Max',
      rangeSeparator: 'to',
      weight: 'Target weight',
      weightUnit: 'kg',
      noTarget: 'No target',
      rest: 'Rest',
      restUnit: 'min',
      restDefault: 'Default',
      restDefaultValue: 'Default · {time}',
      day: 'Training day',
      note: 'Note',
      view: 'View exercise',
      remove: 'Remove from plan',
      removeTitle: 'Remove exercise?',
      removeMessage: '“{name}” will be removed from the plan.',
      cancel: 'Cancel',
      directInput: 'Enter a value directly',
      integer: 'Whole number',
      fraction: 'Decimal place',
      missingTitle: 'Exercise not found',
      missingDescription: 'The exercise is no longer part of this plan.',
      backToPlan: 'To the plan'
    }
  },
  summary: {
    status: {
      COMPLETED: 'Completed',
      ABANDONED: 'Abandoned'
    },
    abandonedHint: 'Completed sets stay saved, open ones do not count.',
    records: {
      title: 'One new personal record | {count} new personal records',
      subtitle: 'Strong – better than in all your previous workouts.',
      badge: 'New',
      weight: '{weight} kg · previously {previous} kg',
      reps: '{reps} reps at {weight} kg · previously {previous} reps',
      weightDelta: '+{delta} kg',
      repsDelta: '+{delta} reps'
    },
    tiles: {
      duration: 'Duration',
      durationHint: 'without breaks',
      sets: 'Sets',
      volume: 'Volume',
      exercises: 'Exercises',
      records: 'Records'
    },
    units: {
      kg: 'kg',
      reps: 'reps'
    },
    exercises: 'Exercises · {count}',
    missed: 'not done',
    record: 'Record',
    feedback: {
      POSITIVE: 'Feedback clean, change to problematic',
      NEGATIVE: 'Feedback problematic, change to clean'
    },
    done: 'Done',
    delete: {
      title: 'Delete workout?',
      message: 'The workout will be deleted permanently.',
      confirm: 'Delete',
      cancel: 'Cancel'
    }
  },
  dayTypes: {
    BOTH: 'Both days',
    A: 'Day A',
    B: 'Day B'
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
  ...workoutTexts,
  restTimer: {
    notificationTitle: 'Rest is over',
    notificationBody: 'Time for set {number} · {exercise}'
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
