import workoutTexts from './workoutDe.js'

export default {
  nav: {
    training: 'Training',
    plans: 'Pläne',
    exercises: 'Übungen',
    statistics: 'Statistik',
    profile: 'Profil'
  },
  frame: {
    menu: 'Menü öffnen',
    menuTitle: 'Menü',
    closeMenu: 'Menü schließen',
    offline: 'Offline',
    syncing: 'Wird aktualisiert …'
  },
  update: {
    pageTitle: 'Neue Version',
    title: 'Bitte aktualisiere die App',
    description: 'Diese Version wird nicht mehr unterstützt. Installiere die neue Version, um weiterzumachen.'
  },
  login: {
    title: 'Anmeldung',
    subtitle: 'Wähle einen Entwicklungsnutzer.',
    loading: 'Nutzer werden geladen',
    emptyTitle: 'Keine Nutzer gefunden',
    emptyDescription: 'Auf dem Server gibt es noch keine Entwicklungsnutzer.',
    loadFailed: 'Die Nutzer konnten nicht geladen werden.',
    loginFailed: 'Die Anmeldung hat nicht geklappt.',
    retry: 'Erneut versuchen'
  },
  profile: {
    title: 'Profil',
    language: 'Sprache',
    languages: {
      de: 'Deutsch',
      en: 'English'
    },
    localeFailed: 'Die Sprache konnte nicht gespeichert werden.',
    logout: 'Abmelden',
    logoutFailed: 'Die Abmeldung hat nicht geklappt.'
  },
  logout: {
    confirmTitle: 'Abmelden?',
    confirmMessage: 'Einige Änderungen sind noch nicht übertragen. Wenn Du Dich jetzt abmeldest, gehen sie verloren.',
    confirm: 'Abmelden',
    cancel: 'Abbrechen'
  },
  unsent: {
    menu: 'Nicht übertragen',
    title: 'Nicht übertragen',
    subtitle: 'Eine Änderung hat der Server abgelehnt | {count} Änderungen hat der Server abgelehnt',
    back: 'Zurück',
    notice: {
      title: 'Eine Änderung nicht übertragen | {count} Änderungen nicht übertragen',
      description: 'Der Server hat sie abgelehnt. Prüfe sie, bevor Du weitermachst.',
      show: 'Anzeigen'
    },
    discardHint: {
      title: 'Verwerfen stellt den Serverstand wieder her',
      description: 'Beim nächsten Abgleich wird Deine Änderung durch den Stand vom Server ersetzt.'
    },
    entryActions: 'Aktionen',
    retry: 'Erneut senden',
    discard: 'Verwerfen',
    retryAll: 'Alle erneut senden',
    emptyTitle: 'Keine abgelehnten Änderungen',
    emptyDescription: 'Hier erscheinen Änderungen, die der Server abgelehnt hat.',
    domains: {
      exercises: 'Übungen',
      plans: 'Pläne',
      workouts: 'Training'
    },
    actions: {
      exerciseCreate: 'Übung angelegt',
      exercisePatch: 'Übung geändert',
      exerciseDelete: 'Übung gelöscht',
      exerciseFavoritePatch: 'Favorit geändert',
      exerciseFeedbackPatch: 'Feedback geändert',
      exerciseNoteCreate: 'Notiz hinzugefügt',
      exerciseNotePatch: 'Notiz geändert',
      exerciseNoteDelete: 'Notiz gelöscht',
      planCreate: 'Plan angelegt',
      planPatch: 'Plan geändert',
      planDelete: 'Plan gelöscht',
      planFavoritePatch: 'Favorit geändert',
      planOrderPatch: 'Reihenfolge geändert',
      planExerciseCreate: 'Übung hinzugefügt',
      planExercisePatch: 'Ziele geändert',
      planExerciseDelete: 'Übung entfernt',
      workoutCreate: 'Workout gestartet',
      workoutPatch: 'Workout geändert',
      workoutDelete: 'Workout gelöscht',
      workoutSetPatch: 'Satz geändert'
    },
    titles: {
      workoutSet: '{exercise} · Satz {number}'
    },
    reasons: {
      EXERCISE_IN_USE: 'Die Übung wird in einem Plan oder in Deinem Trainingsverlauf verwendet.',
      422: 'Die Eingaben wurden abgelehnt.',
      403: 'Dafür fehlt Dir die Berechtigung.',
      404: 'Der Eintrag existiert nicht mehr.',
      unknown: 'Die Änderung konnte nicht verarbeitet werden.',
      generic: 'Der Server hat die Änderung abgelehnt.'
    }
  },
  placeholder: {
    comingSoon: 'Kommt bald',
    statistics: {
      title: 'Statistik',
      description: 'Hier siehst Du bald Deine Fortschritte.'
    }
  },
  training: {
    title: 'Training',
    count: '{n} Training | {n} Trainings',
    start: 'Training starten',
    startPlan: '{name} starten',
    startFromPlan: 'Workout starten',
    quickStart: 'Schnellstart',
    lastUsed: 'Zuletzt am {date}',
    lastUsedDay: 'Zuletzt: {day} am {date}',
    active: {
      running: 'Läuft',
      paused: 'Pausiert',
      started: 'gestartet {time} Uhr',
      sets: 'Sätze',
      next: 'Als Nächstes: {exercise} · Satz {number} von {total}',
      pausedSince: 'Uhr angehalten seit {time} Uhr',
      resume: 'Fortsetzen'
    },
    history: {
      title: 'Verlauf',
      all: 'Alle',
      completed: 'Abgeschlossen',
      abandoned: 'Abgebrochen',
      unsent: 'Nicht übertragen',
      thisWeek: 'Diese Woche',
      lastWeek: 'Letzte Woche',
      month: '{month} · {n} Training | {month} · {n} Trainings',
      today: 'Heute',
      yesterday: 'Gestern',
      minutes: '{n} min',
      hours: '{time} h',
      sets: '{done}/{total} Sätze',
      noResultsTitle: 'Keine Trainings',
      noResultsDescription: 'Für diesen Filter gibt es noch keine Trainings.'
    },
    empty: {
      title: 'Noch keine Trainings',
      description: 'Starte Dein erstes Training mit einem Plan. Danach findest Du hier Deinen Verlauf.'
    },
    startSheet: {
      title: 'Training starten',
      close: 'Schließen',
      plans: 'Plan',
      day: 'Tag',
      suggested: '{day} · Vorschlag',
      submit: 'Starten',
      runningTitle: 'Es läuft schon ein Training',
      runningDescription: '„{name}“ läuft noch. Setze es fort oder beende es, bevor Du ein neues startest.',
      resume: 'Fortsetzen'
    }
  },
  exercises: {
    title: 'Übungen',
    count: '{shown} von {total} Übungen',
    search: 'Übungen suchen',
    close: 'Schließen',
    own: 'Eigene',
    unsent: 'Nicht übertragen',
    favorite: 'Als Favorit markieren',
    unfavorite: 'Favorit entfernen',
    noOptions: 'Keine Einträge',
    emptyTitle: 'Noch keine Übungen',
    emptyDescription: 'Lege Deine erste Übung an.',
    noResultsTitle: 'Keine Treffer',
    noResultsDescription: 'Keine Übung passt zu Deiner Suche und den Filtern.',
    filters: {
      title: 'Filter',
      muscleGroups: 'Muskelgruppe',
      equipment: 'Ausrüstung',
      category: 'Kategorie',
      onlyFavorites: 'Nur Favoriten',
      onlyOwn: 'Nur eigene Übungen',
      favoritesChip: 'Favoriten',
      ownChip: 'Eigene',
      remove: 'Filter {filter} entfernen',
      reset: 'Zurücksetzen',
      resetAll: 'Filter zurücksetzen'
    },
    create: {
      title: 'Übung anlegen',
      name: 'Name',
      category: 'Kategorie',
      submit: 'Anlegen',
      nameRequired: 'Bitte gib einen Namen ein.',
      categoryRequired: 'Bitte wähle eine Kategorie.'
    },
    detail: {
      back: 'Zurück',
      copy: 'Eigene Kopie erstellen',
      copyOf: 'Kopie von {name}',
      more: 'Weitere Aktionen',
      delete: 'Löschen',
      deleteTitle: 'Übung löschen?',
      deleteMessage: '„{name}“ wird gelöscht. Das kannst Du nicht rückgängig machen.',
      cancel: 'Abbrechen',
      system: 'System-Übung',
      own: 'Eigene Übung',
      muscleMap: 'Beanspruchte Muskelgruppen',
      front: 'Vorne',
      backSide: 'Hinten',
      details: 'Details',
      general: 'Allgemein',
      name: 'Name',
      category: 'Kategorie',
      muscleGroups: 'Muskelgruppen',
      equipment: 'Ausrüstung',
      noEquipment: 'Keine',
      rest: 'Empfohlene Pause',
      restValue: '{time} min',
      seconds: 'Sekunden',
      done: 'Fertig',
      directInput: 'Wert direkt eingeben',
      videoUrl: 'Video-URL',
      videoUrlInvalid: 'Bitte gib eine Adresse mit http:// oder https:// ein.',
      notSet: '–',
      execution: 'Ausführung',
      editExecution: 'Bearbeiten',
      executionEmpty: 'Noch keine Schritte beschrieben',
      executionHint: 'Ein Schritt pro Zeile',
      video: 'Video ansehen',
      missingTitle: 'Übung nicht gefunden',
      missingDescription: 'Die Übung wurde gelöscht oder ist nicht mehr vorhanden.',
      backToList: 'Zur Übungsliste'
    }
  },
  plans: {
    title: 'Pläne',
    count: '{shown} von {total} Plänen',
    search: 'Pläne suchen',
    close: 'Schließen',
    done: 'Fertig',
    undo: 'Rückgängig',
    own: 'Eigener',
    system: 'System',
    unsent: 'Nicht übertragen',
    favorite: 'Als Favorit markieren',
    unfavorite: 'Favorit entfernen',
    noOptions: 'Keine Einträge',
    exerciseCount: 'Keine Übungen | Eine Übung | {count} Übungen',
    duration: 'ca. {minutes} min',
    emptyTitle: 'Noch keine Pläne',
    emptyDescription: 'Lege Deinen ersten Plan an.',
    noResultsTitle: 'Keine Treffer',
    noResultsDescription: 'Kein Plan passt zu Deiner Suche und den Filtern.',
    filters: {
      title: 'Filter',
      muscleGroups: 'Muskelgruppe',
      onlyFavorites: 'Nur Favoriten',
      onlyOwn: 'Nur eigene Pläne',
      onlySystem: 'Nur System-Pläne',
      favoritesChip: 'Favoriten',
      ownChip: 'Eigene',
      systemChip: 'System',
      remove: 'Filter {filter} entfernen',
      reset: 'Zurücksetzen',
      resetAll: 'Filter zurücksetzen'
    },
    create: {
      title: 'Plan anlegen',
      name: 'Name',
      submit: 'Anlegen',
      nameRequired: 'Bitte gib einen Namen ein.'
    },
    detail: {
      back: 'Zurück',
      more: 'Weitere Aktionen',
      copy: 'Kopieren',
      copySystem: 'Eigene Kopie erstellen',
      copyName: '{name} (Kopie)',
      sort: 'Sortieren',
      delete: 'Löschen',
      deleteTitle: 'Plan löschen?',
      deleteMessage: '„{name}“ wird gelöscht. Der Trainingsverlauf bleibt erhalten.',
      cancel: 'Abbrechen',
      system: 'System-Plan',
      own: 'Eigener Plan',
      totalSets: 'Keine Sätze | Ein Satz | {count} Sätze',
      muscleMap: 'Trainierte Muskelgruppen',
      front: 'Vorne',
      backSide: 'Hinten',
      setsPerMuscle: 'Sätze je Muskelgruppe',
      setsUnit: 'Sätze',
      untrained: 'Nicht trainiert',
      general: 'Allgemein',
      name: 'Name',
      description: 'Beschreibung',
      notSet: '–',
      duration: 'Geschätzte Dauer',
      durationFormula: '{count} Sätze × 45 s + Pausen',
      exercises: 'Übungen · keine Einträge | Übungen · ein Eintrag | Übungen · {count} Einträge',
      addExercise: 'Übung hinzufügen',
      note: 'Mit Notiz',
      missingTitle: 'Plan nicht gefunden',
      missingDescription: 'Der Plan wurde gelöscht oder ist nicht mehr vorhanden.',
      backToList: 'Zur Planliste'
    },
    targets: {
      reps: '{sets} × {reps}',
      weight: '{weight} kg',
      rest: '{time} Pause'
    },
    picker: {
      title: 'Übung hinzufügen',
      search: 'Übungen suchen',
      emptyTitle: 'Keine Treffer',
      emptyDescription: 'Keine Übung passt zu Deiner Suche.'
    },
    order: {
      title: 'Reihenfolge',
      caption: 'Keine Übungen | Eine Übung | {count} Übungen',
      handle: 'Ziehen zum Sortieren',
      moved: '{name} auf Platz {position}'
    },
    exercise: {
      targets: 'Ziele',
      sets: 'Sätze',
      reps: 'Wiederholungen',
      repsUnit: 'Wdh.',
      repsHint: 'Min liegt nie über Max. Für eine feste Zahl stellst Du beide gleich ein.',
      min: 'Min',
      max: 'Max',
      rangeSeparator: 'bis',
      weight: 'Zielgewicht',
      weightUnit: 'kg',
      noTarget: 'Kein Ziel',
      rest: 'Pause',
      restUnit: 'min',
      restDefault: 'Standard',
      restDefaultValue: 'Standard · {time}',
      day: 'Trainingstag',
      note: 'Notiz',
      view: 'Übung ansehen',
      remove: 'Aus Plan entfernen',
      removeTitle: 'Übung entfernen?',
      removeMessage: '„{name}“ wird aus dem Plan entfernt.',
      cancel: 'Abbrechen',
      directInput: 'Wert direkt eingeben',
      integer: 'Ganze Zahl',
      fraction: 'Nachkommastelle',
      missingTitle: 'Übung nicht gefunden',
      missingDescription: 'Die Übung ist nicht mehr in diesem Plan.',
      backToPlan: 'Zum Plan'
    }
  },
  summary: {
    status: {
      COMPLETED: 'Abgeschlossen',
      ABANDONED: 'Abgebrochen'
    },
    abandonedHint: 'Erledigte Sätze bleiben gespeichert, offene zählen nicht.',
    records: {
      title: 'Eine neue Bestleistung | {count} neue Bestleistungen',
      subtitle: 'Stark – besser als in allen bisherigen Workouts.',
      badge: 'Neu',
      weight: '{weight} kg · bisher {previous} kg',
      reps: '{reps} Wdh. bei {weight} kg · bisher {previous} Wdh.',
      weightDelta: '+{delta} kg',
      repsDelta: '+{delta} Wdh.'
    },
    tiles: {
      duration: 'Dauer',
      durationHint: 'ohne Pausen',
      sets: 'Sätze',
      volume: 'Volumen',
      exercises: 'Übungen',
      records: 'Bestleistungen'
    },
    units: {
      kg: 'kg',
      reps: 'Wdh.'
    },
    exercises: 'Übungen · {count}',
    missed: 'nicht erledigt',
    record: 'Bestleistung',
    feedback: {
      POSITIVE: 'Feedback Sauber, auf Problematisch ändern',
      NEGATIVE: 'Feedback Problematisch, auf Sauber ändern'
    },
    done: 'Fertig',
    delete: {
      title: 'Workout löschen?',
      message: 'Das Workout wird endgültig gelöscht.',
      confirm: 'Löschen',
      cancel: 'Abbrechen'
    }
  },
  dayTypes: {
    BOTH: 'Beide Tage',
    A: 'Tag A',
    B: 'Tag B'
  },
  muscleGroups: {
    CHEST: 'Brust',
    BACK: 'Rücken',
    SHOULDERS: 'Schultern',
    BICEPS: 'Bizeps',
    TRICEPS: 'Trizeps',
    FOREARMS: 'Unterarme',
    ABS: 'Bauch',
    OBLIQUES: 'Seitlicher Bauch',
    QUADS: 'Quadrizeps',
    HAMSTRINGS: 'Beinbeuger',
    GLUTES: 'Gesäß',
    CALVES: 'Waden'
  },
  equipment: {
    BARBELL: 'Langhantel',
    DUMBBELL: 'Kurzhantel',
    MACHINE: 'Maschine',
    CABLE: 'Kabelzug',
    BODYWEIGHT: 'Körpergewicht',
    KETTLEBELL: 'Kettlebell',
    BAND: 'Widerstandsband',
    OTHER: 'Sonstiges'
  },
  categories: {
    COMPOUND: 'Grundübung',
    ISOLATION: 'Isolation',
    CARDIO: 'Cardio',
    STRETCHING: 'Dehnen'
  },
  ...workoutTexts,
  restTimer: {
    notificationTitle: 'Pause vorbei',
    notificationBody: 'Zeit für Satz {number} · {exercise}'
  },
  errors: {
    AUTHENTICATION_REQUIRED: 'Bitte melde Dich an.',
    FORBIDDEN: 'Dafür fehlt Dir die Berechtigung.',
    NOT_FOUND: 'Der Eintrag wurde nicht gefunden.',
    INVALID_REQUEST: 'Die Anfrage ist ungültig.',
    VALIDATION_FAILED: 'Bitte prüfe Deine Eingaben.',
    CONFLICT: 'Der Eintrag wurde inzwischen geändert.',
    RATE_LIMITED: 'Zu viele Anfragen. Bitte versuche es gleich noch einmal.',
    INTERNAL_ERROR: 'Auf dem Server ist ein Fehler aufgetreten.',
    APP_CONTRACT_REQUIRED: 'Die App konnte sich nicht beim Server ausweisen.',
    APP_CONTRACT_UNSUPPORTED: 'Bitte aktualisiere die App.',
    NETWORK: 'Keine Verbindung zum Server.',
    generic: 'Etwas ist schiefgelaufen. Bitte versuche es erneut.'
  }
}
