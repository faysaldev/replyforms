/**
 * How far through the form someone is, 0–100. Based on the page's place in the whole form,
 * not on "page 2 of 4": skipping pages then moves it forward and never changes the total.
 */
export function progressPercent(pageIndex: number, pageCount: number): number {
  if (pageCount <= 1) return 0
  return Math.round((Math.min(Math.max(pageIndex, 0), pageCount) / pageCount) * 100)
}
