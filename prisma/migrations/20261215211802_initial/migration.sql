-- CreateTable
CREATE TABLE "Question" (
    "id" SERIAL NOT NULL,
    "q_title" TEXT NOT NULL,
    "q_name" TEXT NOT NULL,
    "q_content" TEXT NOT NULL,
    "q_category" INTEGER NOT NULL,
    "q_time" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Question_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Answer" (
    "id" SERIAL NOT NULL,
    "question_id" INTEGER NOT NULL,
    "a_name" TEXT NOT NULL,
    "a_content" TEXT NOT NULL,
    "a_time" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Answer_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "Answer" ADD CONSTRAINT "Answer_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "Question"("id") ON DELETE CASCADE ON UPDATE CASCADE;
