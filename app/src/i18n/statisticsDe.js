// Texts of the statistics page (section statistics), split off to keep de.js short
export default {
  statistics: {
    title: 'Statistik',
    tabs: {
      training: 'Training',
      exercises: 'Übungen',
      muscles: 'Muskelgruppen'
    },
    range: '{n} W',
    week: 'KW {n}',
    kg: 'kg',
    training: {
      average: 'Ø pro Woche',
      workouts: 'Workouts',
      volume: 'Volumen',
      workoutsChart: 'Workouts pro Woche',
      volumeChart: 'Volumen pro Woche',
      emptyTitle: 'Noch keine Workouts',
      emptyDescription: 'Schließe ein Workout ab, dann siehst Du hier Deine Wochen.'
    },
    exercises: {
      exercise: 'Übung',
      search: 'Übung suchen',
      close: 'Schließen',
      noOptions: 'Keine Übung gefunden',
      chart: 'Verlauf',
      topSet: 'Top-Satz',
      e1rm: 'e1RM',
      description: 'e1RM schätzt Dein Maximum für eine Wiederholung: Gewicht × (1 + Wdh. / 30).',
      weakerSide: 'Bei einseitigen Sätzen zählt Deine schwächere Seite.',
      chartLabel: 'Top-Satz und e1RM von {name}',
      empty: 'Keine abgeschlossenen Sätze in diesem Zeitraum',
      emptyTitle: 'Noch kein Verlauf',
      emptyDescription: 'Sobald Du Sätze einer Übung abschließt, siehst Du hier ihre Entwicklung.'
    },
    muscles: {
      mapTitle: 'Sätze je Muskelgruppe',
      map: 'Abgeschlossene Sätze je Muskelgruppe, tippe eine Muskelgruppe an',
      front: 'Vorne',
      backSide: 'Hinten',
      chart: 'Sätze pro Woche – {muscle}',
      description: 'Jeder abgeschlossene Satz zählt für alle Muskelgruppen seiner Übung.'
    },
    emptyChart: 'Keine Daten in diesem Zeitraum'
  }
}
