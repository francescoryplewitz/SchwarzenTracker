// Texts of the statistics page (section statistics), split off to keep de.js short
export default {
  statistics: {
    title: 'Statistik',
    tabs: {
      training: 'Training',
      exercises: 'Übungen',
      muscles: 'Muskelgruppen'
    },
    week: 'KW {n}',
    kg: 'kg',
    setUnit: 'Sätze | Satz | Sätze',
    emptyTitle: 'Kein Training in diesem Zeitraum',
    emptyDescription: 'Wähle einen anderen Zeitraum oder schließe ein Workout ab.',
    period: {
      title: 'Zeitraum',
      month: 'Letzter Monat',
      quarter: 'Letztes Quartal',
      year: 'Letztes Jahr',
      all: 'Gesamt',
      custom: 'Eigener Zeitraum',
      short: { month: '1 Monat', quarter: '3 Monate', year: '1 Jahr', all: 'Gesamt' },
      from: 'Von',
      to: 'Bis',
      done: 'Fertig',
      close: 'Schließen',
      previousMonth: 'Voriger Monat',
      nextMonth: 'Nächster Monat'
    },
    training: {
      average: 'Ø pro Woche',
      workouts: 'Workouts',
      volume: 'Volumen',
      workoutUnit: 'Workouts | Workout | Workouts',
      workoutsPer: { week: 'Workouts pro Woche', month: 'Workouts pro Monat' },
      volumePer: { week: 'Volumen pro Woche', month: 'Volumen pro Monat' }
    },
    exercises: {
      count: 'Übungen | 1 Übung | {n} Übungen',
      sort: { workouts: 'Am häufigsten', volume: 'Meistes Volumen' },
      search: 'Übung suchen',
      details: 'Übung und Notizen',
      chart: 'Verlauf',
      topSet: 'Top-Satz',
      topSetUnit: 'kg × {reps}',
      e1rm: 'e1RM',
      description: 'e1RM schätzt Dein Maximum für eine Wiederholung: Gewicht × (1 + Wdh. / 30).',
      weakerSide: 'Bei einseitigen Sätzen zählt Deine schwächere Seite.',
      chartLabel: 'Top-Satz und e1RM von {name}',
      empty: 'Keine Sätze mit Gewicht in diesem Zeitraum'
    },
    muscles: {
      hint: 'Tippe einen Muskel an',
      map: 'Abgeschlossene Sätze je Muskelgruppe, tippe eine Muskelgruppe an',
      front: 'Vorne',
      backSide: 'Hinten',
      setsPer: { week: '{muscle} · Sätze pro Woche', month: '{muscle} · Sätze pro Monat' },
      description: 'Jeder abgeschlossene Satz zählt für alle Muskelgruppen seiner Übung.'
    }
  }
}
