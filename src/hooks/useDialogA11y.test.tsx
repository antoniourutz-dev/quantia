import { useRef, useState } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useDialogA11y } from './useDialogA11y';

function DemoDialog() {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useDialogA11y({
    open,
    onClose: () => setOpen(false),
    containerRef: dialogRef,
  });

  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir diálogo
      </button>
      {open ? (
        <div ref={dialogRef} role="dialog" aria-modal="true" tabIndex={-1}>
          <button type="button">Primero</button>
          <button type="button" onClick={() => setOpen(false)}>
            Cerrar
          </button>
        </div>
      ) : null}
    </div>
  );
}

describe('useDialogA11y', () => {
  it('traps Tab focus inside dialog, closes on Escape, and restores focus to trigger', async () => {
    render(<DemoDialog />);
    const trigger = screen.getByRole('button', { name: 'Abrir diálogo' });
    trigger.focus();
    fireEvent.click(trigger);

    const first = screen.getByRole('button', { name: 'Primero' });
    const close = screen.getByRole('button', { name: 'Cerrar' });

    await waitFor(() => {
      expect(document.activeElement).toBe(first);
    });

    // Shift+Tab from first wraps to last
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(close);

    // Tab from last wraps to first
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(first);

    // Escape closes dialog and restores focus to trigger
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);
  });
});
