// Texts of the statistics page (section statistics), split off to keep en.js short
export default {
  statistics: {
    title: 'Statistics',
    tabs: {
      training: 'Training',
      exercises: 'Exercises',
      muscles: 'Muscle groups'
    },
    range: '{n} W',
    week: 'W{n}',
    kg: 'kg',
    training: {
      average: 'Ø per week',
      workouts: 'Workouts',
      volume: 'Volume',
      workoutsChart: 'Workouts per week',
      volumeChart: 'Volume per week',
      emptyTitle: 'No workouts yet',
      emptyDescription: 'Complete a workout to see your weeks here.'
    },
    exercises: {
      exercise: 'Exercise',
      search: 'Search exercise',
      close: 'Close',
      noOptions: 'No exercise found',
      chart: 'Progress',
      topSet: 'Top set',
      e1rm: 'e1RM',
      description: 'e1RM estimates your one-rep max: weight × (1 + reps / 30).',
      weakerSide: 'For unilateral sets your weaker side counts.',
      chartLabel: 'Top set and e1RM of {name}',
      empty: 'No completed sets in this period',
      emptyTitle: 'No history yet',
      emptyDescription: 'Once you complete sets of an exercise, you will see its progress here.'
    },
    muscles: {
      mapTitle: 'Sets per muscle group',
      map: 'Completed sets per muscle group, tap a muscle group',
      front: 'Front',
      backSide: 'Back',
      chart: 'Sets per week – {muscle}',
      description: 'Every completed set counts for all muscle groups of its exercise.'
    },
    emptyChart: 'No data in this period'
  }
}
