// Start page and account menu
export default {
  start: {
    apple: 'Mit Apple anmelden',
    google: 'Mit Google anmelden',
    // Only dev builds have the button and its text
    ...(import.meta.env.DEV && { devUser: 'Als Testnutzer starten' }),
    loginFailed: 'Die Anmeldung hat nicht geklappt',
    expiredTitle: 'Deine Sitzung ist abgelaufen',
    expiredDescription: 'Melde Dich mit demselben Konto an, dann bleiben alle Daten auf diesem Gerät erhalten.',
    discardTitle: 'Anderes Konto verwenden?',
    discardMessage: 'Auf diesem Gerät ist noch eine Änderung eines anderen Kontos, die nicht übertragen ist. Sie geht verloren, wenn Du fortfährst. | Auf diesem Gerät sind noch {count} Änderungen eines anderen Kontos, die nicht übertragen sind. Sie gehen verloren, wenn Du fortfährst.',
    discard: 'Verwerfen und fortfahren',
    cancel: 'Abbrechen'
  },
  profile: {
    photoAdd: 'Profilbild hinzufügen',
    photoChange: 'Profilbild ändern',
    photoTitle: 'Profilbild',
    photoChoose: 'Neues Bild wählen',
    photoRemove: 'Bild entfernen',
    photoFailed: 'Das Profilbild wurde nicht gespeichert',
    photoUnreadable: 'Dieses Bild kann nicht gelesen werden. Wähle bitte ein anderes.',
    close: 'Schließen',
    workoutsTotal: 'Workouts',
    workoutsMonth: 'im Monat',
    language: 'Sprache',
    languages: {
      de: 'Deutsch',
      en: 'English'
    },
    localeFailed: 'Die Sprache konnte nicht gespeichert werden.',
    account: 'Konto',
    cancel: 'Abbrechen',
    signOut: 'Abmelden',
    signOutTitle: 'Abmelden?',
    signOutMessage: 'Deine Daten werden von diesem Gerät entfernt und sind nach der nächsten Anmeldung wieder da. | Eine Änderung ist noch nicht übertragen und geht verloren. Alles andere ist nach der nächsten Anmeldung wieder da. | {count} Änderungen sind noch nicht übertragen und gehen verloren. Alles andere ist nach der nächsten Anmeldung wieder da.',
    signOutFailed: 'Das Abmelden hat nicht geklappt',
    delete: 'Konto löschen',
    deleteTitle: 'Konto löschen?',
    deleteMessage: 'Dein Konto wird sofort gelöscht, mit allen Workouts, eigenen Plänen und eigenen Übungen. Das kannst Du nicht rückgängig machen.',
    deleteWithApple: 'Zur Bestätigung meldest Du Dich noch einmal mit Apple an.',
    deleteFailed: 'Dein Konto wurde nicht gelöscht',
    deleteUnconfirmed: 'Das Löschen ist nicht bestätigt',
    deleteUnconfirmedDescription: 'Die Verbindung ist abgebrochen, Dein Konto kann schon gelöscht sein. Versuche es noch einmal, sobald Du online bist.',
    deleteForbidden: 'Bestätige bitte mit der Apple-ID, mit der Du in der App angemeldet bist.'
  }
}
