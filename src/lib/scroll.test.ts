import { afterEach, describe, expect, it, vi } from 'vitest';
import { scrollAppToTop } from './scroll';

describe('scrollAppToTop', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('scrolls the active app scroll container when present instead of window', () => {
    const container = document.createElement('main');
    container.setAttribute('data-app-scroll-container', 'true');
    const containerScrollTo = vi.fn();
    container.scrollTo = containerScrollTo;
    document.body.appendChild(container);

    const windowScrollTo = vi.fn();
    window.scrollTo = windowScrollTo;

    scrollAppToTop('smooth');

    expect(containerScrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'smooth' });
    expect(windowScrollTo).not.toHaveBeenCalled();
  });

  it('falls back to window.scrollTo when no app scroll container is mounted', () => {
    const windowScrollTo = vi.fn();
    window.scrollTo = windowScrollTo;

    scrollAppToTop('instant');

    expect(windowScrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' });
  });
});
