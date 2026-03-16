-- CreateEnum
CREATE TYPE "ExerciseExecutionFeedback" AS ENUM ('POSITIVE', 'NEGATIVE');

-- CreateTable
CREATE TABLE "UserExerciseExecutionFeedback" (
    "id" TEXT NOT NULL,
    "userId" INTEGER NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "feedback" "ExerciseExecutionFeedback" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserExerciseExecutionFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UserExerciseExecutionFeedback_userId_exerciseId_key" ON "UserExerciseExecutionFeedback"("userId", "exerciseId");

-- AddForeignKey
ALTER TABLE "UserExerciseExecutionFeedback" ADD CONSTRAINT "UserExerciseExecutionFeedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserExerciseExecutionFeedback" ADD CONSTRAINT "UserExerciseExecutionFeedback_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;
