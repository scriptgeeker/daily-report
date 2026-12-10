import { useCallback, useRef } from 'react';

export function useRememberedHeight(key: string): (el: HTMLTextAreaElement | null) => void {
  const cleanupRef = useRef<(() => void) | null>(null);

  return useCallback(
    (el: HTMLTextAreaElement | null) => {
      cleanupRef.current?.();
      cleanupRef.current = null;
      if (!el) return;

      const saved = Number(window.localStorage.getItem(key));
      if (Number.isFinite(saved) && saved >= 120) {
        el.style.height = `${saved}px`;
      }

      let timer: number | undefined;
      const observer = new ResizeObserver(() => {
        const height = Math.round(el.offsetHeight);
        if (!height) return;
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          try {
            window.localStorage.setItem(key, String(height));
          } catch {
            /* storage full: keep working without persistence */
          }
        }, 250);
      });
      observer.observe(el);

      cleanupRef.current = () => {
        observer.disconnect();
        window.clearTimeout(timer);
      };
    },
    [key],
  );
}
