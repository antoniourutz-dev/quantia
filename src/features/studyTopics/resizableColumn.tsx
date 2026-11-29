import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';

/** Columnas laterales del lector con anchura ajustable (solo escritorio). */
export type ColumnSpec = {
  /** Clave de localStorage donde se recuerda la anchura elegida. */
  storageKey: string;
  /** Anchura mínima en píxeles. */
  min: number;
  /** Anchura máxima en píxeles (además se limita al 45 % de la ventana). */
  max: number;
};

export const TOC_COLUMN: ColumnSpec = { storageKey: 'kuantia:study-reader:toc-width', min: 220, max: 560 };
export const SIDE_PANEL_COLUMN: ColumnSpec = { storageKey: 'kuantia:study-reader:panel-width', min: 300, max: 640 };

const KEY_STEP = 16;

export function clampColumnWidth(width: number, spec: ColumnSpec, viewportWidth?: number): number {
  const viewportMax = viewportWidth ? Math.floor(viewportWidth * 0.45) : spec.max;
  const max = Math.max(spec.min, Math.min(spec.max, viewportMax));
  return Math.round(Math.min(max, Math.max(spec.min, width)));
}

export function readColumnWidth(spec: ColumnSpec): number | null {
  try {
    const raw = window.localStorage.getItem(spec.storageKey);
    if (!raw) return null;
    const value = Number(raw);
    return Number.isFinite(value) ? clampColumnWidth(value, spec) : null;
  } catch {
    return null;
  }
}

function writeColumnWidth(spec: ColumnSpec, width: number | null) {
  try {
    if (width === null) window.localStorage.removeItem(spec.storageKey);
    else window.localStorage.setItem(spec.storageKey, String(width));
  } catch {
    // Sin almacenamiento: la anchura vale solo para esta sesión.
  }
}

/**
 * Anchura de una columna lateral. `null` significa «sin ajustar»: se usan las
 * anchuras por defecto del diseño (que cambian con el tamaño de pantalla).
 */
export function useColumnWidth(spec: ColumnSpec) {
  const [width, setWidthState] = useState<number | null>(() => readColumnWidth(spec));

  const setWidth = useCallback(
    (next: number | null, persist = true) => {
      const value = next === null ? null : clampColumnWidth(next, spec, window.innerWidth);
      setWidthState(value);
      if (persist) writeColumnWidth(spec, value);
    },
    [spec],
  );

  // Si la ventana se estrecha, la columna no puede quedar más ancha que el límite.
  useEffect(() => {
    if (width === null) return;
    const onResize = () => {
      const clamped = clampColumnWidth(width, spec, window.innerWidth);
      if (clamped !== width) setWidthState(clamped);
    };
    window.addEventListener('resize', onResize);
    onResize();
    return () => window.removeEventListener('resize', onResize);
  }, [width, spec]);

  return [width, setWidth] as const;
}

type HandleProps = {
  /** Lado de la columna en el que está el tirador. */
  side: 'left' | 'right';
  label: string;
  width: number | null;
  spec: ColumnSpec;
  /** Elemento de la columna, para leer la anchura real cuando aún no se ha ajustado. */
  columnRef: React.RefObject<HTMLElement>;
  onChange: (width: number | null, persist?: boolean) => void;
};

/** Tirador vertical para cambiar la anchura de una columna (ratón, táctil o teclado). */
export function ColumnResizeHandle({ side, label, width, spec, columnRef, onChange }: HandleProps) {
  const drag = useRef<{ startX: number; startWidth: number; last: number } | null>(null);
  const [active, setActive] = useState(false);

  const current = () => width ?? columnRef.current?.getBoundingClientRect().width ?? spec.min;

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const startWidth = current();
    drag.current = { startX: event.clientX, startWidth, last: startWidth };
    event.currentTarget.setPointerCapture(event.pointerId);
    setActive(true);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state) return;
    const delta = event.clientX - state.startX;
    const next = clampColumnWidth(
      side === 'right' ? state.startWidth + delta : state.startWidth - delta,
      spec,
      window.innerWidth,
    );
    state.last = next;
    onChange(next, false);
  };

  const finish = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state) return;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setActive(false);
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
    onChange(state.last, true);
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const grow = side === 'right' ? 'ArrowRight' : 'ArrowLeft';
    const shrink = side === 'right' ? 'ArrowLeft' : 'ArrowRight';
    if (event.key === grow || event.key === shrink) {
      event.preventDefault();
      onChange(current() + (event.key === grow ? KEY_STEP : -KEY_STEP));
    } else if (event.key === 'Home') {
      event.preventDefault();
      onChange(spec.min);
    } else if (event.key === 'Escape' || event.key === 'Enter') {
      event.preventDefault();
      onChange(null);
    }
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuemin={spec.min}
      aria-valuemax={spec.max}
      aria-valuenow={Math.round(current())}
      tabIndex={0}
      title={`${label}. Arrastra para cambiar la anchura; doble clic para volver a la anchura inicial.`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finish}
      onPointerCancel={finish}
      onDoubleClick={() => onChange(null)}
      onKeyDown={onKeyDown}
      className="study-reader-chrome group relative z-10 -mx-1 hidden w-2 shrink-0 cursor-col-resize touch-none select-none outline-none lg:block"
    >
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 rounded-full transition-colors ${
          active ? 'bg-indigo-500' : 'bg-transparent group-hover:bg-indigo-300 group-focus-visible:bg-indigo-500'
        }`}
      />
    </div>
  );
}
