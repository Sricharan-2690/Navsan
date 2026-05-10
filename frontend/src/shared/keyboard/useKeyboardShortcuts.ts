import { useEffect } from 'react';

type KeyHandler = (e: KeyboardEvent) => void;

export type KeyMap = Record<string, KeyHandler>;

function matches(e: KeyboardEvent, combo: string): boolean {
  const parts = combo.split('+').map((p) => p.trim());
  const key = parts[parts.length - 1];
  const wantShift = parts.includes('Shift');
  const wantMeta = parts.includes('Meta') || parts.includes('Cmd');
  const wantCtrl = parts.includes('Ctrl');
  const wantAlt = parts.includes('Alt');

  if (e.shiftKey !== wantShift) return false;
  if (e.metaKey !== wantMeta) return false;
  if (e.ctrlKey !== wantCtrl) return false;
  if (e.altKey !== wantAlt) return false;
  return e.key === key || e.key.toLowerCase() === key.toLowerCase();
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') return true;
  return target.isContentEditable;
}

export function useKeyboardShortcuts(keyMap: KeyMap, deps: ReadonlyArray<unknown> = []) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const editable = isEditableTarget(e.target);
      if (editable) {
        const isCmdOrCtrlK = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k';
        const isEscape = e.key === 'Escape';
        if (!isCmdOrCtrlK && !isEscape) return;
      }
      for (const [combo, handler] of Object.entries(keyMap)) {
        if (matches(e, combo)) {
          handler(e);
          return;
        }
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
