import QUIZ from '../data/section-quiz.json';

// Section quizzes: a few questions right below the text they ask about.
// `at` is where a question belongs: a concept id ("c001") in Revise, or
// "cram-<n>" for the cram sheet section "## <n>. ...".
const BY_SECTION = {};
for (const question of QUIZ) (BY_SECTION[question.at] ??= []).push(question);

export const sectionQuestions = (at) => BY_SECTION[at] || [];

// records: progress.quiz
export function quizScore(at, records) {
  const questions = sectionQuestions(at);
  return {
    total: questions.length,
    answered: questions.filter((q) => records[q.id]).length,
    correct: questions.filter((q) => records[q.id]?.correct).length,
  };
}
