import { create } from 'zustand';
import { useEffect } from 'react';
import { Undo2 } from 'lucide-react';
import { sound } from '../sound/sound';
import { vi } from '../constants/vi';

interface ToastState { id: number; text: string; undo?: () => void; show: boolean }
const useStore = create<ToastState>(() => ({ id: 0, text: '', show: false }));
let timer: ReturnType<typeof setTimeout> | undefined;

/** One toast at a time: a new one replaces the old. 3.5 s. */
export function useToast() {
  return {
    show(text: string, undo?: () => void) {
      clearTimeout(timer);
      useStore.setState((s) => ({ id: s.id + 1, text, undo, show: true }));
      timer = setTimeout(() => useStore.setState({ show: false }), 3500);
    },
    hide() { clearTimeout(timer); useStore.setState({ show: false }); },
  };
}

export function ToastHost() {
  const { text, undo, show } = useStore();
  useEffect(() => () => clearTimeout(timer), []);
  return (
    <div className={`toast${show ? ' show' : ''}`} role="status" aria-live="polite">
      <span className="toast-t">{text}</span>
      {undo && (
        <button type="button" className="toast-b" onClick={() => { sound.play('undo'); undo(); useStore.setState({ show: false }); }}>
          <Undo2 size={20} strokeWidth={1.75} aria-hidden="true" />{vi.common.undo}
        </button>
      )}
    </div>
  );
}
