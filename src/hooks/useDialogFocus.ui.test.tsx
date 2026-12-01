import { useRef, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useDialogFocus } from './useDialogFocus';

function Dialog({ children, name = 'Principal' }: { children?: React.ReactNode; name?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogFocus(ref);
  return <div ref={ref} tabIndex={-1} role="dialog" aria-label={name}>
    <button>Primero {name}</button>{children}<button>Último {name}</button>
    <button hidden>Oculto</button>
  </div>;
}
function Nested() {
  const [open, setOpen] = useState(false);
  return <Dialog><button onClick={() => setOpen(true)}>Abrir panel</button>
    {open && <Dialog name="Secundario"><button onClick={() => setOpen(false)}>Cerrar panel</button></Dialog>}
  </Dialog>;
}
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('dialog focus', () => {
  it('focuses, wraps Tab, blocks background focus and returns to the opener', async () => {
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
    const user = userEvent.setup();
    const opener = document.createElement('button');
    opener.textContent = 'Abrir'; document.body.append(opener); opener.focus();
    const view = render(<Dialog />);
    expect(screen.getByRole('button', { name: 'Primero Principal' })).toHaveFocus();
    screen.getByRole('button', { name: 'Último Principal' }).focus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Primero Principal' })).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Último Principal' })).toHaveFocus();
    opener.focus();
    expect(screen.getByRole('button', { name: 'Primero Principal' })).toHaveFocus();
    view.unmount();
    await waitFor(() => expect(opener).toHaveFocus());
    opener.remove();
  });

  it('contains focus in the foremost dialog and restores its opener when closed', async () => {
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
    const user = userEvent.setup(); render(<Nested />);
    await user.click(screen.getByRole('button', { name: 'Abrir panel' }));
    expect(screen.getByRole('button', { name: 'Primero Secundario' })).toHaveFocus();
    screen.getByRole('button', { name: 'Último Secundario' }).focus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Primero Secundario' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Cerrar panel' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Abrir panel' })).toHaveFocus());
  });
});
