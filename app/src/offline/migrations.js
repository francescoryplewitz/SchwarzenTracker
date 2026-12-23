// Append a new entry for every schema change, never edit a released one
export const migrations = [
  {
    toVersion: 1,
    statements: [
      // Offline writes in send order; state is pending or failed, payload is JSON
      `CREATE TABLE outbox (
        id TEXT PRIMARY KEY NOT NULL,
        seq INTEGER NOT NULL,
        kind TEXT NOT NULL,
        entityId TEXT NOT NULL,
        payload TEXT NOT NULL,
        state TEXT NOT NULL,
        errorStatus INTEGER,
        createdAt TEXT NOT NULL
      )`,
      // Small app values (e.g. the current user) as JSON
      `CREATE TABLE kv (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL,
        updatedAt TEXT NOT NULL
      )`
    ]
  },
  {
    toVersion: 2,
    statements: [
      // Exercise library: system exercises and the own exercises of the user (snapshot of GET /api/exercises/snapshot)
      `CREATE TABLE exercises (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        category TEXT NOT NULL,
        equipment TEXT,
        videoUrl TEXT,
        recommendedRestSeconds INTEGER,
        isSystem INTEGER NOT NULL,
        isFavorite INTEGER NOT NULL,
        forkedFromId TEXT,
        createdById INTEGER,
        updatedAt TEXT NOT NULL
      )`,
      // Muscle groups of an exercise in their stored order (rowid)
      `CREATE TABLE exerciseMuscleGroups (
        exerciseId TEXT NOT NULL,
        muscleGroup TEXT NOT NULL,
        PRIMARY KEY (exerciseId, muscleGroup)
      )`,
      // Error code of the server answer of a failed entry (e.g. EXERCISE_IN_USE)
      'ALTER TABLE outbox ADD COLUMN errorCode TEXT'
    ]
  },
  {
    toVersion: 3,
    statements: [
      // Training plans: system plans and the own plans of the user (snapshot of GET /api/plans/snapshot)
      `CREATE TABLE plans (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        isSystem INTEGER NOT NULL,
        isFavorite INTEGER NOT NULL,
        createdById INTEGER,
        updatedAt TEXT NOT NULL
      )`,
      // Exercises of a plan with their targets; the same exercise may appear several times in one plan
      `CREATE TABLE planExercises (
        id TEXT PRIMARY KEY NOT NULL,
        planId TEXT NOT NULL,
        exerciseId TEXT NOT NULL,
        dayType TEXT NOT NULL,
        sortOrder INTEGER NOT NULL,
        sets INTEGER NOT NULL,
        minReps INTEGER NOT NULL,
        maxReps INTEGER NOT NULL,
        targetWeight REAL,
        restSeconds INTEGER,
        notes TEXT,
        updatedAt TEXT NOT NULL
      )`,
      // Parent record of a child write (e.g. the plan of a plan exercise); the flush holds the child behind its parent
      'ALTER TABLE outbox ADD COLUMN parentId TEXT'
    ]
  },
  {
    toVersion: 4,
    statements: [
      // Workouts of the user (snapshot of GET /api/workouts/snapshot); planName keeps the name when the plan is gone
      `CREATE TABLE workouts (
        id TEXT PRIMARY KEY NOT NULL,
        planId TEXT,
        planName TEXT NOT NULL,
        dayType TEXT,
        status TEXT NOT NULL,
        startedAt TEXT NOT NULL,
        completedAt TEXT,
        pausedAt TEXT,
        totalPausedMs INTEGER NOT NULL,
        updatedAt TEXT NOT NULL
      )`,
      // Sets of a workout in their order; exerciseId stays when the exercise is gone (history)
      `CREATE TABLE workoutSets (
        id TEXT PRIMARY KEY NOT NULL,
        workoutId TEXT NOT NULL,
        planExerciseId TEXT,
        exerciseId TEXT NOT NULL,
        setNumber INTEGER NOT NULL,
        sortOrder INTEGER NOT NULL,
        weight REAL,
        reps INTEGER,
        targetWeight REAL,
        targetMinReps INTEGER NOT NULL,
        targetMaxReps INTEGER NOT NULL,
        restSeconds INTEGER NOT NULL,
        completedAt TEXT,
        updatedAt TEXT NOT NULL
      )`,
      // Notes of the user per exercise (history, newest first by createdAt)
      `CREATE TABLE exerciseNotes (
        id TEXT PRIMARY KEY NOT NULL,
        exerciseId TEXT NOT NULL,
        note TEXT NOT NULL,
        createdAt TEXT NOT NULL,
        updatedAt TEXT NOT NULL
      )`,
      // Execution feedback of the user per exercise (POSITIVE or NEGATIVE)
      'ALTER TABLE exercises ADD COLUMN executionFeedback TEXT'
    ]
  },
  {
    toVersion: 5,
    statements: [
      // Own warm-up rest of a plan exercise; null uses its rest between two sets
      'ALTER TABLE planExercises ADD COLUMN warmupRestSeconds INTEGER',
      // One record per exercise of a workout with its warm-up (rest as a copy from the plan, time the warm-up was done);
      // workouts started before this version have none
      `CREATE TABLE workoutExercises (
        id TEXT PRIMARY KEY NOT NULL,
        workoutId TEXT NOT NULL,
        exerciseId TEXT NOT NULL,
        warmupRestSeconds INTEGER NOT NULL,
        warmupCompletedAt TEXT,
        updatedAt TEXT NOT NULL
      )`
    ]
  },
  {
    toVersion: 6,
    statements: [
      // How an exercise can be trained: BILATERAL, UNILATERAL or EITHER (then the plan exercise and the set decide)
      "ALTER TABLE exercises ADD COLUMN laterality TEXT NOT NULL DEFAULT 'EITHER'",
      'ALTER TABLE planExercises ADD COLUMN unilateral INTEGER NOT NULL DEFAULT 0',
      // Unilateral set: weight and reps are the left side, completedAt is set once both sides are done;
      // the side columns are null for a bilateral set
      'ALTER TABLE workoutSets ADD COLUMN unilateral INTEGER NOT NULL DEFAULT 0',
      'ALTER TABLE workoutSets ADD COLUMN rightWeight REAL',
      'ALTER TABLE workoutSets ADD COLUMN rightReps INTEGER',
      'ALTER TABLE workoutSets ADD COLUMN leftCompletedAt TEXT',
      'ALTER TABLE workoutSets ADD COLUMN rightCompletedAt TEXT'
    ]
  },
  {
    toVersion: 7,
    statements: [
      // Texts and exact muscles of the system exercises (exercise catalog), empty for own exercises; the lists are JSON
      "ALTER TABLE exercises ADD COLUMN summary TEXT NOT NULL DEFAULT ''",
      "ALTER TABLE exercises ADD COLUMN searchTerms TEXT NOT NULL DEFAULT '[]'",
      "ALTER TABLE exercises ADD COLUMN primaryMuscles TEXT NOT NULL DEFAULT '[]'",
      "ALTER TABLE exercises ADD COLUMN secondaryMuscles TEXT NOT NULL DEFAULT '[]'"
    ]
  }
]
