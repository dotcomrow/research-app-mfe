import { useLayoutEffect, useRef, type ReactNode } from "react";

type ModalLayerProps = {
  active: boolean;
  children: ReactNode;
  dismissible?: boolean;
  onClose: () => void;
};

const focusableSelector = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

function getDeepActiveElement(document: Document): Element | null {
  let active: Element | null = document.activeElement;
  while (active?.shadowRoot?.activeElement) {
    active = active.shadowRoot.activeElement;
  }
  return active;
}

function focusableElements(dialog: HTMLElement): HTMLElement[] {
  return Array.from(dialog.querySelectorAll<HTMLElement>(focusableSelector)).filter((element) => {
    const style = getComputedStyle(element);
    return style.display !== "none" && style.visibility !== "hidden" && element.getClientRects().length > 0;
  });
}

export function ModalLayer({ active, children, dismissible = true, onClose }: ModalLayerProps) {
  const boundaryRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const dismissibleRef = useRef(dismissible);
  onCloseRef.current = onClose;
  dismissibleRef.current = dismissible;

  useLayoutEffect(() => {
    if (active) return;
    const ownerDocument = boundaryRef.current?.ownerDocument;
    if (!ownerDocument) return;

    const rememberTrigger = (event: MouseEvent) => {
      const trigger = event.composedPath().find((target) =>
        target instanceof HTMLElement && target.matches(focusableSelector),
      );
      if (trigger instanceof HTMLElement) returnFocusRef.current = trigger;
    };
    ownerDocument.addEventListener("click", rememberTrigger, true);
    return () => ownerDocument.removeEventListener("click", rememberTrigger, true);
  }, [active]);

  useLayoutEffect(() => {
    if (!active) return;
    const boundary = boundaryRef.current;
    const dialog = boundary?.querySelector<HTMLElement>("[role='dialog'][aria-modal='true']");
    if (!boundary || !dialog) return;

    const ownerDocument = boundary.ownerDocument;
    const previousFocus = returnFocusRef.current ?? getDeepActiveElement(ownerDocument);
    const html = ownerDocument.documentElement;
    const body = ownerDocument.body;
    const previousHtmlOverflow = html.style.overflow;
    const previousBodyOverflow = body.style.overflow;
    const previousHtmlOverscroll = html.style.overscrollBehavior;
    const previousBodyOverscroll = body.style.overscrollBehavior;
    const appRoot = boundary.closest(".signal-root");
    const background = appRoot
      ? Array.from(appRoot.children).filter((element): element is HTMLElement => element instanceof HTMLElement && element !== boundary)
      : [];
    const backgroundState = background.map((element) => ({
      ariaHidden: element.getAttribute("aria-hidden"),
      element,
      inert: element.inert,
    }));

    background.forEach((element) => {
      element.inert = true;
      element.setAttribute("aria-hidden", "true");
    });
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    body.style.overscrollBehavior = "none";

    const focusFirst = () => {
      const first = focusableElements(dialog)[0];
      first?.focus({ preventScroll: true });
    };
    if (!dialog.contains(getDeepActiveElement(ownerDocument))) focusFirst();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        if (dismissibleRef.current) onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = focusableElements(dialog);
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const current = getDeepActiveElement(ownerDocument);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (current === first || !dialog.contains(current))) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      } else if (!event.shiftKey && (current === last || !dialog.contains(current))) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };
    const handleFocusIn = (event: FocusEvent) => {
      if (!event.composedPath().includes(dialog)) focusFirst();
    };
    ownerDocument.addEventListener("keydown", handleKeyDown, true);
    ownerDocument.addEventListener("focusin", handleFocusIn, true);

    return () => {
      ownerDocument.removeEventListener("keydown", handleKeyDown, true);
      ownerDocument.removeEventListener("focusin", handleFocusIn, true);
      backgroundState.forEach(({ ariaHidden, element, inert }) => {
        element.inert = inert;
        if (ariaHidden === null) element.removeAttribute("aria-hidden");
        else element.setAttribute("aria-hidden", ariaHidden);
      });
      html.style.overflow = previousHtmlOverflow;
      body.style.overflow = previousBodyOverflow;
      html.style.overscrollBehavior = previousHtmlOverscroll;
      body.style.overscrollBehavior = previousBodyOverscroll;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
      returnFocusRef.current = null;
    };
  }, [active]);

  return <div ref={boundaryRef} className="modal-boundary">{children}</div>;
}
