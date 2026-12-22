import type { Form, FormDefinition } from "@/features/forms/types"
import { FIELD_REGISTRY } from "../fields/registry"

export interface TranslatableText {
  /** See features/i18n/localize.ts for the format. */
  key: string
  text: string
  /** What it is, for the person translating. */
  what: string
  /** Has a built-in translation, so nothing is missing without one of your own. */
  builtIn?: "submit" | "next" | "back"
}
export interface TextGroup {
  id: string
  name: string
  texts: TranslatableText[]
}

/** Every text respondents can see, in the order they meet it. Hints and errors translate themselves, and so do buttons until you write your own. */
export function translatableTexts(form: Pick<Form, "title" | "description" | "settings">, def: FormDefinition): TextGroup[] {
  const present = (list: (Omit<TranslatableText, "text"> & { text: string | null | undefined })[]) => list.filter((t): t is TranslatableText => Boolean(t.text?.trim()))
  const s = form.settings
  const groups: TextGroup[] = [
    {
      id: "form",
      name: "Form",
      texts: present([
        { key: "form.title", what: "Title", text: form.title },
        { key: "form.description", what: "Description", text: form.description },
      ]),
    },
  ]
  def.pages.forEach((page, p) => {
    const texts = present([{ key: `p.${page.id}.title`, what: "Page title", text: page.title }])
    for (const id of page.fieldIds) {
      const f = def.fields[id]
      if (!f || f.type === "hidden" || f.type === "divider") continue
      const what = FIELD_REGISTRY[f.type].label
      texts.push(
        ...present([
          { key: `f.${id}.label`, what, text: f.label },
          { key: `f.${id}.description`, what: `${what}: description`, text: f.description },
          { key: `f.${id}.placeholder`, what: `${what}: placeholder`, text: f.placeholder },
          ...(f.rows ?? []).map((r) => ({ key: `f.${id}.r.${r.id}`, what: `${what}: row`, text: r.label })),
          ...(f.options ?? []).map((o) => ({ key: `f.${id}.o.${o.id}`, what: `${what}: option`, text: o.label })),
          { key: `f.${id}.minLabel`, what: `${what}: low end`, text: f.minLabel },
          { key: `f.${id}.maxLabel`, what: `${what}: high end`, text: f.maxLabel },
          ...(def.quiz.enabled
            ? [
                { key: `f.${id}.feedbackCorrect`, what: "Feedback when right", text: f.quiz?.feedbackCorrect },
                { key: `f.${id}.feedbackWrong`, what: "Feedback when wrong", text: f.quiz?.feedbackWrong },
              ]
            : []),
        ]),
      )
    }
    groups.push({ id: page.id, name: page.title || `Page ${p + 1}`, texts })
  })
  const buttons = [
    { name: "submit", what: "Button on the last page", text: s.submitLabel },
    { name: "next", what: "Button to the next page", text: s.nextLabel },
    { name: "back", what: "Button to the page before", text: s.backLabel },
  ] as const
  groups.push({
    id: "buttons",
    name: "Buttons",
    texts: buttons.map(({ name, what, text }) => (text?.trim() ? { key: `settings.${name}Label`, what, text } : { key: `settings.${name}Label`, what, text: "", builtIn: name })),
  })
  groups.push({
    id: "end",
    name: "After submitting",
    texts: present([
      { key: "settings.thankYouTitle", what: "Thank-you title", text: s.thankYouTitle },
      { key: "settings.thankYouMessage", what: "Thank-you message", text: s.thankYouMessage },
      ...def.endings.flatMap((e, i) => [
        { key: `e.${e.id}.title`, what: `Ending ${i + 1}: title`, text: e.title },
        { key: `e.${e.id}.message`, what: `Ending ${i + 1}: message`, text: e.message },
      ]),
      ...(s.autoresponder.enabled
        ? [
            { key: "mail.subject", what: "Confirmation email: subject", text: s.autoresponder.subject },
            { key: "mail.message", what: "Confirmation email: message", text: s.autoresponder.message },
          ]
        : []),
    ]),
  })
  return groups.filter((g) => g.texts.length > 0)
}
