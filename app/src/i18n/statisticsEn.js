// Texts of the statistics page (section statistics), split off to keep en.js short
export default {
  statistics: {
    title: 'Statistics',
    tabs: {
      training: 'Training',
      exercises: 'Exercises',
      muscles: 'Muscle groups'
    },
    week: 'W{n}',
    kg: 'kg',
    setUnit: 'sets | set | sets',
    emptyTitle: 'No training in this period',
    emptyDescription: 'Choose another period or complete a workout.',
    period: {
      title: 'Period',
      month: 'Last month',
      quarter: 'Last quarter',
      year: 'Last year',
      all: 'All time',
      custom: 'Custom period',
      short: { month: '1 month', quarter: '3 months', year: '1 year', all: 'All time' },
      from: 'From',
      to: 'To',
      done: 'Done',
      close: 'Close',
      previousMonth: 'Previous month',
      nextMonth: 'Next month'
    },
    training: {
      average: 'Ø per week',
      workouts: 'Workouts',
      volume: 'Volume',
      workoutUnit: 'workouts | workout | workouts',
      workoutsPer: { week: 'Workouts per week', month: 'Workouts per month' },
      volumePer: { week: 'Volume per week', month: 'Volume per month' }
    },
    exercises: {
      count: 'exercises | 1 exercise | {n} exercises',
      sort: { workouts: 'Most frequent', volume: 'Most volume' },
      search: 'Search exercise',
      details: 'Exercise and notes',
      chart: 'Progress',
      topSet: 'Top set',
      topSetUnit: 'kg × {reps}',
      e1rm: 'e1RM',
      description: 'e1RM estimates your one-rep max: weight × (1 + reps / 30).',
      weakerSide: 'For unilateral sets your weaker side counts.',
      chartLabel: 'Top set and e1RM of {name}',
      empty: 'No sets with weight in this period'
    },
    muscles: {
      hint: 'Tap a muscle',
      map: 'Completed sets per muscle group, tap a muscle group',
      front: 'Front',
      backSide: 'Back',
      setsPer: { week: '{muscle} · Sets per week', month: '{muscle} · Sets per month' },
      description: 'Every completed set counts for all muscle groups of its exercise.'
    }
  }
}
