/**
 * How far through the form someone is, 0–100. Based on the page's place in the whole form,
 * not on "page 2 of 4": skipping pages then moves it forward and never changes the total.
 * `pageIndex` has a fraction (halfway page 2 = 1.5). One question at a time, one page is enough (`single`).
 */
export function progressPercent(pageIndex: number, pageCount: number, single = false): number {
  if (pageCount <= 1 && !single) return 0
  return Math.round((Math.min(Math.max(pageIndex, 0), pageCount) / pageCount) * 100)
}

/** How much of a page is filled in, 0–1: its required questions, or all of them when none is. */
export function answeredShare(questions: { id: string }[], required: ReadonlySet<string>, answered: (id: string) => boolean): number {
  const must = questions.filter((q) => required.has(q.id))
  const counted = must.length ? must : questions
  return counted.length ? counted.filter((q) => answered(q.id)).length / counted.length : 0
}
