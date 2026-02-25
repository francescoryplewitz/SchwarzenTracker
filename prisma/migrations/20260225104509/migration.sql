-- CreateTable
CREATE TABLE "ExerciseNoteHistory" (
    "id" TEXT NOT NULL,
    "userId" INTEGER NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExerciseNoteHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ExerciseNoteHistory_userId_exerciseId_createdAt_idx" ON "ExerciseNoteHistory"("userId", "exerciseId", "createdAt");

-- AddForeignKey
ALTER TABLE "ExerciseNoteHistory" ADD CONSTRAINT "ExerciseNoteHistory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciseNoteHistory" ADD CONSTRAINT "ExerciseNoteHistory_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;
