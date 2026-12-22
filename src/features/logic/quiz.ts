import { isEmptyAnswer } from "./engine"

/**
 * Marks a quiz in the builder's preview. Copy of replyforms-server forms.quiz.ts: on the live form
 * only the server marks, because correct answers never reach respondents' browsers.
 */

export interface GradableField {
  id: string
  type: string
  quiz?: { points: number; correct: string[] }
}

export interface QuizResult {
  score: number
  max: number
  percent: number
  /** Per marked question, in form order. */
  questions: { fieldId: string; correct: boolean; earned: number; points: number }[]
}

const clean = (v: unknown) => String(v).trim().replace(/\s+/g, " ").toLowerCase()

export function isCorrect(field: GradableField, answer: unknown): boolean {
  const accepted = field.quiz?.correct ?? []
  if (isEmptyAnswer(answer) || accepted.length === 0) return false
  if (Array.isArray(answer)) return answer.length === accepted.length && accepted.every((id) => answer.includes(id)) // exactly the right set
  if (field.type === "short_text") return accepted.some((a) => clean(a) === clean(answer))
  if (field.type === "number") return accepted.some((a) => a.trim() !== "" && Number(a) === Number(answer))
  return accepted.includes(String(answer))
}

/** Only questions the respondent was asked count towards the maximum. */
export function gradeQuiz(fields: GradableField[], answers: Record<string, unknown>): QuizResult {
  const questions = fields
    .filter((f) => f.quiz && f.quiz.correct.length > 0)
    .map((f) => {
      const correct = isCorrect(f, answers[f.id])
      return { fieldId: f.id, correct, earned: correct ? f.quiz!.points : 0, points: f.quiz!.points }
    })
  const sum = (key: "earned" | "points") => Math.round(questions.reduce((total, q) => total + q[key], 0) * 100) / 100
  const score = sum("earned")
  const max = sum("points")
  return { score, max, percent: max > 0 ? Math.round((score / max) * 100) : 0, questions }
}
