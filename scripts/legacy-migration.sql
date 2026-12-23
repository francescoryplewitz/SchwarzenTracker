-- Copies the data of the old web app (schema "legacy") into the new schema (psql variable "target").
-- Run by scripts/migrate-legacy-data.js inside one transaction.
-- Dropped without replacement (Owner decisions in docs/migration-roadmap.md):
--   ExerciseVariant, ExerciseVariantTranslation, ExerciseImage, PlanExerciseSet, PlanExerciseProgressSet
--   and the old ExerciseNote, which only held a copy of the newest ExerciseNoteHistory entry,
--   and the unused test exercise "Rückenmaschine".
-- Run npm run db:seed afterwards: it turns the old exercises into their catalog entries.

SET search_path TO :"target";

TRUNCATE "User", "Exercise", "ExerciseTranslation", "ExerciseNote", "UserExerciseFavorite",
  "UserExerciseExecutionFeedback", "TrainingPlan", "TrainingPlanTranslation", "PlanExercise",
  "UserPlanFavorite", "Workout", "WorkoutSet" RESTART IDENTITY CASCADE;

INSERT INTO "User" ("id", "lastName", "firstName", "email", "mobile", "roles", "externalId", "createdAt", "modifiedAt", "isActive", "filterSettings", "locale")
SELECT "id", "lastName", "firstName", "email", "mobile", "roles", "externalId", "createdAt", "modifiedAt", "isActive", "filterSettings", "locale"
FROM legacy."User";

SELECT setval(pg_get_serial_sequence('"User"', 'id'), max("id")) FROM "User";

INSERT INTO "Exercise" ("id", "name", "description", "muscleGroups", "category", "equipment", "videoUrl", "recommendedRestSeconds", "isSystem", "forkedFromId", "createdById", "createdAt", "updatedAt")
SELECT "id", "name", "description", "muscleGroups"::text[]::"MuscleGroup"[], "category"::text::"ExerciseCategory", "equipment"::text::"Equipment", "videoUrl", "recommendedRestSeconds", "isSystem", "forkedFromId", "createdById", "createdAt", "updatedAt"
FROM legacy."Exercise"
WHERE "id" <> 'cmmt1zji700kps01eg7eru1d1';

INSERT INTO "ExerciseTranslation" ("exerciseId", "locale", "name", "description")
SELECT "exerciseId", "locale", "name", "description"
FROM legacy."ExerciseTranslation";

-- The history holds every note; a latest note without history predates the history table
INSERT INTO "ExerciseNote" ("id", "userId", "exerciseId", "note", "createdAt", "updatedAt")
SELECT "id", "userId", "exerciseId", "note", "createdAt", "updatedAt"
FROM legacy."ExerciseNoteHistory"
UNION ALL
SELECT n."id", n."userId", n."exerciseId", n."note", n."createdAt", n."updatedAt"
FROM legacy."ExerciseNote" n
WHERE NOT EXISTS (SELECT 1 FROM legacy."ExerciseNoteHistory" h WHERE h."userId" = n."userId" AND h."exerciseId" = n."exerciseId");

INSERT INTO "UserExerciseFavorite" ("userId", "exerciseId", "createdAt")
SELECT "userId", "exerciseId", "createdAt"
FROM legacy."UserExerciseFavorite";

INSERT INTO "UserExerciseExecutionFeedback" ("id", "userId", "exerciseId", "feedback", "createdAt", "updatedAt")
SELECT "id", "userId", "exerciseId", "feedback"::text::"ExerciseExecutionFeedback", "createdAt", "updatedAt"
FROM legacy."UserExerciseExecutionFeedback";

INSERT INTO "TrainingPlan" ("id", "name", "description", "isSystem", "createdById", "createdAt", "updatedAt")
SELECT "id", "name", "description", "isSystem", "createdById", "createdAt", "updatedAt"
FROM legacy."TrainingPlan";

INSERT INTO "TrainingPlanTranslation" ("trainingPlanId", "locale", "name", "description")
SELECT "trainingPlanId", "locale", "name", "description"
FROM legacy."TrainingPlanTranslation";

INSERT INTO "PlanExercise" ("id", "planId", "exerciseId", "dayType", "sortOrder", "sets", "minReps", "maxReps", "targetWeight", "restSeconds", "notes", "createdAt", "updatedAt")
SELECT "id", "planId", "exerciseId", "dayType"::text::"PlanDayType", "sortOrder", "sets", "minReps", "maxReps", "targetWeight", "restSeconds", "notes", "createdAt", "updatedAt"
FROM legacy."PlanExercise";

INSERT INTO "UserPlanFavorite" ("userId", "planId", "createdAt")
SELECT "userId", "planId", "createdAt"
FROM legacy."UserPlanFavorite";

INSERT INTO "Workout" ("id", "planId", "userId", "planName", "dayType", "status", "startedAt", "completedAt", "pausedAt", "totalPausedMs", "createdAt", "updatedAt")
SELECT "id", "planId", "userId", "planName", "dayType"::text::"WorkoutDayType", "status"::text::"WorkoutStatus", "startedAt", "completedAt", "pausedAt", "totalPausedMs", "createdAt", "updatedAt"
FROM legacy."Workout";

-- The exercise comes from the plan exercise; the rest falls back like the old app did (plan, exercise, 90 s)
INSERT INTO "WorkoutSet" ("id", "workoutId", "planExerciseId", "exerciseId", "setNumber", "weight", "reps", "targetWeight", "targetMinReps", "targetMaxReps", "restSeconds", "completedAt", "sortOrder", "createdAt", "updatedAt")
SELECT s."id", s."workoutId", s."planExerciseId", pe."exerciseId", s."setNumber", s."weight", s."reps", s."targetWeight", s."targetMinReps", s."targetMaxReps",
  COALESCE(NULLIF(s."restSeconds", 0), NULLIF(pe."restSeconds", 0), NULLIF(e."recommendedRestSeconds", 0), 90), s."completedAt", s."sortOrder", s."createdAt", s."updatedAt"
FROM legacy."WorkoutSet" s
JOIN legacy."PlanExercise" pe ON pe."id" = s."planExerciseId"
JOIN legacy."Exercise" e ON e."id" = pe."exerciseId";
