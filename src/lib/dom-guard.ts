/** The direct child of `parent` that `node` now lives in, when a translator or extension wrapped it. */
function wrapperIn(parent: Node, node: Node): ChildNode | null {
  let at: Node | null = node
  while (at && at.parentNode !== parent) at = at.parentNode
  return at as ChildNode | null
}

/**
 * Page translators and browser extensions move or replace text that React put on the page. React
 * then calls removeChild or insertBefore with a node that is no longer where it left it, which
 * throws and takes the whole screen down (facebook/react#11538). These two methods do what React
 * meant instead. Calls with nodes in the right place behave exactly as before.
 */
export function guardDom(proto: Node = Node.prototype) {
  const { removeChild, insertBefore } = proto
  proto.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child.parentNode === this) return removeChild.call(this, child) as T
    const wrapper = wrapperIn(this, child)
    // Only the wrapper made for this one text: one that holds more would take the rest with it.
    if (wrapper && wrapper.textContent === child.textContent) removeChild.call(this, wrapper)
    else if (child.parentNode) removeChild.call(child.parentNode, child)
    return child
  }
  proto.insertBefore = function <T extends Node>(this: Node, node: T, before: Node | null): T {
    if (!before || before.parentNode === this) return insertBefore.call(this, node, before) as T
    return insertBefore.call(this, node, wrapperIn(this, before)) as T
  }
}
