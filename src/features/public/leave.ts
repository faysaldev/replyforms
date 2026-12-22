/** Leaves the form. From an embed the whole page goes, not just the frame. */
export function goTo(url: string) {
  try {
    window.top!.location.href = url
  } catch {
    window.location.href = url
  }
}
