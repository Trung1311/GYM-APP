import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

export type ToastKind = 'rest' | 'warn' | 'pr' | 'info';

export interface ToastInput {
  kind: ToastKind;
  title: string;
  detail?: string;
  durationMs?: number;
}

interface ToastItem extends ToastInput {
  id: number;
}

interface ToastApi {
  notify: (toast: ToastInput) => void;
}

const Context = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef<Map<number, number>>(new Map());

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timers.current.delete(id);
    }
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((toast: ToastInput) => {
    const id = nextId.current++;
    const duration = toast.durationMs ?? (toast.kind === 'pr' ? 6500 : 5000);
    setItems((prev) => {
      const next = [...prev, { ...toast, id }];
      return next.length > 3 ? next.slice(next.length - 3) : next;
    });
    const timer = window.setTimeout(() => dismiss(id), duration);
    timers.current.set(id, timer);
  }, [dismiss]);

  useEffect(() => {
    const active = timers.current;
    return () => {
      for (const timer of active.values()) window.clearTimeout(timer);
      active.clear();
    };
  }, []);

  return (
    <Context value={{ notify }}>
      {children}
      {items.length > 0 && (
        <div className="toasts" role="status" aria-live="polite">
          {items.map((t) => (
            <div key={t.id} className={`toast ${t.kind}`}>
              <div>
                <strong>{t.title}</strong>
                {t.detail && <span>{t.detail}</span>}
              </div>
              <button type="button" aria-label="Đóng thông báo" onClick={() => dismiss(t.id)}>×</button>
            </div>
          ))}
        </div>
      )}
    </Context>
  );
}

export function useToast() {
  const api = useContext(Context);
  if (!api) throw new Error('useToast phải nằm trong ToastProvider');
  return api;
}
