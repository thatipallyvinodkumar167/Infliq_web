import { useEffect, useRef } from 'react';

const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
const pressable = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest('a[href], button, [role="button"], [role="link"], [role="switch"], [role="menuitemradio"], [role="tab"]');

/** Page-level video shortcuts. Off while typing, with modifier keys, inside dialogs, and for Space / Enter on a focused control. Return true when handled. */
export function useVideoKeys(handler: (key: string, e: KeyboardEvent) => boolean | void) {
  const fn = useRef(handler); fn.current = handler;
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
      if (document.querySelector('[role="dialog"]')) return;
      if ((e.key === ' ' || e.key === 'Enter') && pressable(e.target)) return;
      if (fn.current(e.key.length === 1 ? e.key.toLowerCase() : e.key, e)) e.preventDefault();
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
}
