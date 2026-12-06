const scrollableOverflow = /^(auto|scroll|overlay)$/;

function wheelPixels(event: WheelEvent, element: HTMLElement): { left: number; top: number } {
  const scale = event.deltaMode === WheelEvent.DOM_DELTA_LINE
    ? 16
    : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
      ? Math.max(1, element.clientHeight)
      : 1;
  return {
    left: event.deltaX * scale,
    top: event.deltaY * scale,
  };
}

function canConsumeDelta(element: HTMLElement, left: number, top: number): boolean {
  if (top < 0 && element.scrollTop > 0) return true;
  if (top > 0 && element.scrollTop + element.clientHeight < element.scrollHeight - 1) return true;
  if (left < 0 && element.scrollLeft > 0) return true;
  if (left > 0 && element.scrollLeft + element.clientWidth < element.scrollWidth - 1) return true;
  return false;
}

function scrollableParent(target: Element, boundary: HTMLElement, event: WheelEvent): HTMLElement | null {
  const view = boundary.ownerDocument.defaultView;
  let current: HTMLElement | null = target instanceof HTMLElement ? target : target.parentElement;
  while (current && boundary.contains(current)) {
    const style = view?.getComputedStyle(current);
    const vertical = scrollableOverflow.test(style?.overflowY ?? "") && current.scrollHeight > current.clientHeight + 1;
    const horizontal = scrollableOverflow.test(style?.overflowX ?? "") && current.scrollWidth > current.clientWidth + 1;
    if (vertical || horizontal) {
      const delta = wheelPixels(event, current);
      if (canConsumeDelta(current, delta.left, delta.top)) return current;
    }
    if (current === boundary) break;
    current = current.parentElement;
  }
  return null;
}

/**
 * Keeps wheel and trackpad scrolling inside the Research surface. The shell
 * intentionally locks document scrolling, so nested MFE scroll regions need
 * to consume the gesture instead of allowing it to escape to the page.
 */
export function installReliableWheelScrolling(root: HTMLElement): () => void {
  const handleWheel = (event: WheelEvent) => {
    if (event.defaultPrevented || event.ctrlKey || !event.cancelable || !(event.target instanceof Element)) return;
    const scroller = scrollableParent(event.target, root, event);
    if (!scroller) return;
    const delta = wheelPixels(event, scroller);
    event.preventDefault();
    scroller.scrollBy({ left: delta.left, top: delta.top, behavior: "auto" });
  };

  root.addEventListener("wheel", handleWheel, { capture: true, passive: false });
  return () => root.removeEventListener("wheel", handleWheel, true);
}
