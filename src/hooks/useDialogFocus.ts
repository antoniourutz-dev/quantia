import { useLayoutEffect, type RefObject } from 'react';

const stacks = new WeakMap<Document, HTMLElement[]>();
const selector = 'button, a[href], input, select, textarea, [tabindex], [contenteditable="true"]';

const focusableIn = (root: HTMLElement) => Array.from(root.querySelectorAll<HTMLElement>(selector))
  .filter(element => element.tabIndex >= 0 && !element.matches(':disabled') &&
    !element.closest('[hidden], [inert]') && element.getClientRects().length > 0 &&
    getComputedStyle(element).visibility !== 'hidden');

/** Focus stays in the foremost modal and returns to the control that opened it. */
export function useDialogFocus<T extends HTMLElement>(ref: RefObject<T>, active = true, contain = true) {
  useLayoutEffect(() => {
    const root = ref.current;
    if (!active || !root) return;
    const doc = root.ownerDocument;
    const previous = doc.activeElement instanceof HTMLElement ? doc.activeElement : null;
    const stack = stacks.get(doc) ?? [];
    if (contain) {
      stack.push(root);
      stacks.set(doc, stack);
    }
    const isTop = () => stack[stack.length - 1] === root;
    const focusFirst = () => (focusableIn(root)[0] ?? root).focus({ preventScroll: true });
    focusFirst();
    const onKey = (event: KeyboardEvent) => {
      if (!isTop() || event.key !== 'Tab' || event.defaultPrevented) return;
      const items = focusableIn(root);
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !root.contains(doc.activeElement) ||
        (event.shiftKey && (doc.activeElement === first || doc.activeElement === root)) ||
        (!event.shiftKey && doc.activeElement === last)) {
        event.preventDefault();
        (event.shiftKey ? last ?? root : first ?? root).focus({ preventScroll: true });
      }
    };
    const onFocus = (event: FocusEvent) => {
      if (isTop() && event.target instanceof Node && !root.contains(event.target)) focusFirst();
    };
    if (contain) {
      doc.addEventListener('keydown', onKey, true);
      doc.addEventListener('focusin', onFocus);
    }
    return () => {
      doc.removeEventListener('keydown', onKey, true);
      doc.removeEventListener('focusin', onFocus);
      const index = stack.lastIndexOf(root);
      if (index >= 0) stack.splice(index, 1);
      queueMicrotask(() => {
        const top = stack[stack.length - 1];
        if (previous?.isConnected && !root.contains(previous) && (!top || top.contains(previous)))
          previous.focus({ preventScroll: true });
      });
    };
  }, [ref, active, contain]);
}
