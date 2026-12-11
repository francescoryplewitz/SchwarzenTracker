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
  }
]
