import { create } from 'zustand';
import { useEffect } from 'react';
import { Undo2 } from 'lucide-react';
import { sound } from '../sound/sound';
import { vi } from '../constants/vi';

export interface ToastAction { label: string; run: () => void }
interface ToastState { id: number; text: string; undo?: () => void; action?: ToastAction; show: boolean }
const useStore = create<ToastState>(() => ({ id: 0, text: '', show: false }));
let timer: ReturnType<typeof setTimeout> | undefined;

/** One toast at a time: a new one replaces the old. 3.5 s. */
export function useToast() {
  return {
    /** `undo` = the Hoàn tác button; `action` = any other single button (update toasts). Action toasts stay 8 s. */
    show(text: string, undo?: () => void, action?: ToastAction) {
      clearTimeout(timer);
      useStore.setState((s) => ({ id: s.id + 1, text, undo, action, show: true }));
      timer = setTimeout(() => useStore.setState({ show: false }), action ? 8000 : 3500);
    },
    hide() { clearTimeout(timer); useStore.setState({ show: false }); },
  };
}

/** Ctrl+Z: run the visible toast's Hoàn tác, if any. Returns whether it did. */
export function runToastUndo(): boolean {
  const { undo, show } = useStore.getState();
  if (!show || !undo) return false;
  sound.play('undo');
  undo();
  useStore.setState({ show: false });
  return true;
}

export function ToastHost() {
  const { text, undo, action, show } = useStore();
  useEffect(() => () => clearTimeout(timer), []);
  return (
    <div className={`toast${show ? ' show' : ''}`} role="status" aria-live="polite">
      <span className="toast-t">{text}</span>
      {undo && (
        <button type="button" className="toast-b" onClick={() => { sound.play('undo'); undo(); useStore.setState({ show: false }); }}>
          <Undo2 size={20} strokeWidth={1.75} aria-hidden="true" />{vi.common.undo}
        </button>
      )}
      {action && !undo && (
        <button type="button" className="toast-b" onClick={() => { action.run(); useStore.setState({ show: false }); }}>{action.label}</button>
      )}
    </div>
  );
}
