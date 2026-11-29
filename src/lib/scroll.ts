export const scrollAppToTop = (behavior: ScrollBehavior = 'auto'): void => {
  if (typeof document !== 'undefined') {
    const container = document.querySelector<HTMLElement>('[data-app-scroll-container="true"]');
    if (container) {
      if (typeof container.scrollTo === 'function') {
        container.scrollTo({ top: 0, left: 0, behavior });
      } else {
        container.scrollTop = 0;
      }
      return;
    }
  }

  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    window.scrollTo({ top: 0, left: 0, behavior });
  }
};
