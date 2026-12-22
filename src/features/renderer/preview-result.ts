import type { FormDefinition, FormSettings } from "@/features/forms/types"
import { localizeField, translator } from "@/features/i18n/localize"
import { answerText } from "@/features/logic/answer-text"
import { SCORE_IDS, computeLogic, resolveEnding, type Answers } from "@/features/logic/engine"
import { pipe } from "@/features/logic/piping"
import { gradeQuiz } from "@/features/logic/quiz"
import type { ThankYou } from "./form-renderer"
import { answerLookup } from "./lookup"

/**
 * What submitting would show, worked out in the builder's preview. Mirrors receiptFor() in
 * replyforms-server src/modules/public/public.results.ts; live forms always ask the server.
 */
export function previewResult(form: { title: string; settings: FormSettings }, def: FormDefinition, answers: Answers, language: string): ThankYou {
  const t = translator(def, language)
  const state = computeLogic(def, answers)
  const localized = { ...def, fields: Object.fromEntries(Object.entries(def.fields).map(([id, f]) => [id, localizeField(f, t)])) }
  const marked = def.pages.flatMap((p) => p.fieldIds).flatMap((id) => (state.visible.has(id) && def.fields[id] ? [def.fields[id]] : []))
  const quiz = def.quiz.enabled ? gradeQuiz(marked, state.effective) : null
  const ending = resolveEnding(def, { ...state.scope, ...(quiz ? { [SCORE_IDS.score]: quiz.score, [SCORE_IDS.percent]: quiz.percent } : {}) })

  const answered = answerLookup(t("form.title", form.title), localized, state.effective, state.variables)
  const lookup = (id: string) => (id === "score" ? quiz && String(quiz.score) : id === "percent" ? quiz && `${quiz.percent}%` : answered(id)) ?? undefined
  const say = (key: string, text: string | undefined) => (text ? pipe(t(key, text), lookup) : null)
  const s = form.settings
  const redirect = ending ? ending.redirectUrl : s.redirectUrl
  const { showScore, showAnswers, passPercent } = def.quiz

  return {
    title: ending ? say(`e.${ending.id}.title`, ending.title) : say("settings.thankYouTitle", s.thankYouTitle),
    message: ending ? say(`e.${ending.id}.message`, ending.message) : say("settings.thankYouMessage", s.thankYouMessage),
    redirectUrl: redirect ? pipe(redirect, lookup, encodeURIComponent) : null,
    quiz:
      quiz && (showScore || showAnswers)
        ? {
            score: showScore ? quiz.score : null,
            max: showScore ? quiz.max : null,
            percent: showScore ? quiz.percent : null,
            passed: passPercent === undefined ? null : quiz.percent >= passPercent,
            questions: showAnswers
              ? quiz.questions.map((q) => {
                  const field = localized.fields[q.fieldId]!
                  const marks = field.quiz!
                  const feedback = q.correct ? marks.feedbackCorrect : marks.feedbackWrong
                  return {
                    ...q,
                    label: pipe(field.label, lookup),
                    answer: answerText(field, state.effective[q.fieldId], ", "),
                    correctAnswer: field.options ? answerText({ ...field, type: "multi_choice" }, marks.correct, ", ") : marks.correct.join(" / "),
                    feedback: feedback ? pipe(t(`f.${field.id}.${q.correct ? "feedbackCorrect" : "feedbackWrong"}`, feedback), lookup) : null,
                  }
                })
              : [],
          }
        : null,
  }
}
