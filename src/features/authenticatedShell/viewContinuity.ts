import { createContext, useContext, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { ShellView } from './shellTypes';

export type ViewMemory = Map<string, unknown>;
export const createViewMemory = (): ViewMemory => new Map();
export const ViewMemoryContext = createContext<{ memory: ViewMemory; scope: string } | null>(null);
const memoryKey = (scope: string, name: string) => JSON.stringify([scope, name]);

// UI-only state: lives inside one authenticated shell, partitioned by curriculum.
// No persistence of questions, answers, tokens, or statistics.
export function useViewMemoryState<T>(name: string, initial: T) {
  const context = useContext(ViewMemoryContext);
  const memory = context?.memory;
  const key = memoryKey(context?.scope ?? '', name);
  const [value, setValue] = useState<T>(() => memory?.has(key) ? memory.get(key) as T : initial);
  useLayoutEffect(() => { memory?.set(key, value); }, [memory, key, value]);
  return [value, setValue] as const;
}

export const preservesScroll = (view: ShellView) => ['study-bank','study-topics','stats'].includes(view);

// Restore once content is available, not when a short loading placeholder mounts.
// The reader has its own portal and anchor logic; callers disable while it is open.
export function useViewScroll(view: ShellView, ready: boolean) {
  const context = useContext(ViewMemoryContext);
  const memory = context?.memory;
  const key = memoryKey(context?.scope ?? '', 'scroll:' + view);
  const ref = useRef<HTMLDivElement>(null);
  const restored = useRef(false);
  useLayoutEffect(() => {
    if (!ready || !memory || !ref.current) return;
    const container = ref.current.closest<HTMLElement>('[data-app-scroll-container]');
    if (!container) return;
    if (!restored.current) {
      const saved = memory.get(key);
      container.scrollTop = typeof saved === 'number' && Number.isFinite(saved) ? Math.max(0, saved) : 0;
      restored.current = true;
    }
    const save = () => { memory.set(key, container.scrollTop); };
    container.addEventListener('scroll', save, { passive: true });
    return () => container.removeEventListener('scroll', save);
  }, [key, memory, ready]);
  return ref;
}

// Local, bounded User Timing entries; no network collection and no personal data.
// Starts at React's view commit, ends at the next frame with its ready marker.
// Excludes time before commit and does not claim that backend writes are complete.
export function useNavigationTiming(view: ShellView, mainRef: RefObject<HTMLElement>, curriculum: string) {
  useLayoutEffect(() => {
    if (!['study-bank','study-topics','stats','test-selection','test-active','test-results'].includes(view)) return;
    const container = mainRef.current;
    if (!container || typeof performance.measure !== 'function' || typeof MutationObserver === 'undefined') return;
    const start = performance.now();
    const name = 'quantia:navigation:commit-to-ready:' + view;
    let frame = 0;
    let completed = false;
    const hasReady = () => {
      const node = container.querySelector<HTMLElement>('[data-qt-ready-view="' + view + '"]');
      return Boolean(node && node.style.display !== 'none' && !node.closest('[hidden]'));
    };
    const observer = new MutationObserver(() => check());
    const check = () => {
      if (completed || frame || !hasReady()) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        if (completed || !hasReady()) return;
        completed = true;
        observer.disconnect();
        try {
          if (performance.getEntriesByName(name).length >= 20) performance.clearMeasures(name);
          performance.measure(name, { start, end: performance.now() });
        } catch { /* User Timing unavailable in older browser */ }
      });
    };
    observer.observe(container, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-qt-ready-view','hidden','style'] });
    check();
    return () => { completed = true; observer.disconnect(); if (frame) window.cancelAnimationFrame(frame); };
  }, [view, mainRef, curriculum]);
}
