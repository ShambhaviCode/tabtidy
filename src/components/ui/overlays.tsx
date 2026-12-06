import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button, IconButton, inputClass } from './primitives';

// ---------------------------------------------------------------------------
// Dialog: native <dialog> gives focus trapping, Esc and inert background.
// ---------------------------------------------------------------------------

export function Dialog({ open, onClose, title, description, children, footer, width = 420 }: { open: boolean; onClose: () => void; title: string; description?: ReactNode; children?: ReactNode; footer?: ReactNode; width?: number }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-auto max-w-[calc(100vw-24px)] rounded-[20px] border border-line bg-surface p-0 text-fg shadow-pop open:animate-pop-in"
      style={{ width }}
      aria-labelledby="tt-dialog-title"
    >
      {open && (
        <div className="p-5">
          <div className="flex items-start justify-between gap-4">
            <h2 id="tt-dialog-title" className="display text-[30px]">
              {title}
            </h2>
            <IconButton label="Close" size="sm" onClick={onClose} className="-mt-1 -mr-1">
              <X size={16} />
            </IconButton>
          </div>
          {description && <div className="mt-2 text-[14px] leading-relaxed text-muted">{description}</div>}
          {children && <div className="mt-4">{children}</div>}
          {footer && <div className="mt-5 flex justify-end gap-2">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}

export interface ConfirmOptions {
  title: string;
  description: ReactNode;
  confirmLabel: string;
  tone?: 'danger' | 'primary';
}

export interface PromptOptions {
  title: string;
  description?: ReactNode;
  label: string;
  initial?: string;
  confirmLabel: string;
  maxLength?: number;
}

type DialogState =
  | { kind: 'confirm'; opts: ConfirmOptions; resolve: (v: boolean) => void }
  | { kind: 'prompt'; opts: PromptOptions; resolve: (v: string | null) => void }
  | null;

const DialogContext = createContext<{ confirm: (o: ConfirmOptions) => Promise<boolean>; prompt: (o: PromptOptions) => Promise<string | null> } | null>(null);

export function DialogProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DialogState>(null);
  const [value, setValue] = useState('');
  const confirm = useCallback((opts: ConfirmOptions) => new Promise<boolean>((resolve) => setState({ kind: 'confirm', opts, resolve })), []);
  const prompt = useCallback(
    (opts: PromptOptions) =>
      new Promise<string | null>((resolve) => {
        setValue(opts.initial ?? '');
        setState({ kind: 'prompt', opts, resolve });
      }),
    [],
  );
  const close = (result: boolean | string | null) => {
    if (!state) return;
    if (state.kind === 'confirm') state.resolve(result === true);
    else state.resolve(typeof result === 'string' ? result : null);
    setState(null);
  };
  return (
    <DialogContext.Provider value={{ confirm, prompt }}>
      {children}
      <Dialog
        open={!!state}
        onClose={() => close(state?.kind === 'confirm' ? false : null)}
        title={state?.opts.title ?? ''}
        description={state?.opts.description}
        footer={
          state && (
            <>
              <Button variant="ghost" onClick={() => close(state.kind === 'confirm' ? false : null)}>
                Cancel
              </Button>
              <Button
                variant={state.kind === 'confirm' && state.opts.tone === 'danger' ? 'danger' : 'primary'}
                onClick={() => close(state.kind === 'confirm' ? true : value.trim())}
                disabled={state.kind === 'prompt' && !value.trim()}
                autoFocus={state.kind === 'confirm'}
              >
                {state.opts.confirmLabel}
              </Button>
            </>
          )
        }
      >
        {state?.kind === 'prompt' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (value.trim()) close(value.trim());
            }}
          >
            <label className="mb-1.5 block text-[13px] font-medium text-muted" htmlFor="tt-prompt">
              {state.opts.label}
            </label>
            <input id="tt-prompt" autoFocus className={inputClass} value={value} maxLength={state.opts.maxLength ?? 60} onChange={(e) => setValue(e.target.value)} onFocus={(e) => e.currentTarget.select()} />
          </form>
        )}
      </Dialog>
    </DialogContext.Provider>
  );
}

export function useDialogs() {
  const ctx = useContext(DialogContext);
  if (!ctx) throw new Error('DialogProvider missing');
  return ctx;
}

// ---------------------------------------------------------------------------
// Toasts
// ---------------------------------------------------------------------------

export interface Toast {
  id: number;
  message: ReactNode;
  tone?: 'default' | 'error';
  action?: { label: string; run: () => void | Promise<void> };
  duration?: number;
}

const ToastContext = createContext<{ show: (t: Omit<Toast, 'id'>) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const show = useCallback((t: Omit<Toast, 'id'>) => {
    const id = Date.now() + Math.random();
    setToasts((list) => [...list.slice(-2), { ...t, id }]);
    window.setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), t.duration ?? (t.action ? 8000 : 4000));
  }, []);
  const dismiss = (id: number) => setToasts((list) => list.filter((x) => x.id !== id));
  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-3 z-50 flex flex-col items-center gap-2 px-3" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`pointer-events-auto flex max-w-[420px] items-center gap-3 rounded-[14px] py-2.5 pr-2 pl-4 text-[13px] shadow-pop animate-pop-in ${t.tone === 'error' ? 'bg-coral-ink text-white' : 'bg-[#24232b] text-[#faf8f3]'}`}>
            <span className="min-w-0 flex-1">{t.message}</span>
            {t.action && (
              <button
                type="button"
                className="rounded-[8px] px-2.5 py-1 text-[13px] font-semibold text-coral hover:bg-white/10"
                onClick={async () => {
                  dismiss(t.id);
                  await t.action!.run();
                }}
              >
                {t.action.label}
              </button>
            )}
            <button type="button" aria-label="Dismiss" className="rounded-[8px] p-1 opacity-60 hover:bg-white/10 hover:opacity-100" onClick={() => dismiss(t.id)}>
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('ToastProvider missing');
  return ctx.show;
}

// ---------------------------------------------------------------------------
// Menu: used for "more" buttons and right-click context menus.
// Keyboard: arrows move, Enter activates, Esc closes, focus returns.
// ---------------------------------------------------------------------------

export interface MenuItem {
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
  separatorBefore?: boolean;
}

export function Menu({ anchor, items, onClose }: { anchor: { x: number; y: number }; items: MenuItem[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(anchor);
  const returnFocus = useRef<Element | null>(typeof document !== 'undefined' ? document.activeElement : null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos({ x: Math.max(8, Math.min(anchor.x, window.innerWidth - r.width - 8)), y: Math.max(8, Math.min(anchor.y, window.innerHeight - r.height - 8)) });
    el.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
  }, [anchor.x, anchor.y]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('blur', onClose);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('blur', onClose);
      (returnFocus.current as HTMLElement | null)?.focus?.();
    };
  }, [onClose]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const buttons = [...(ref.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])];
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      buttons[(i + 1) % buttons.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      buttons[(i - 1 + buttons.length) % buttons.length]?.focus();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <div ref={ref} role="menu" onKeyDown={onKeyDown} className="fixed z-50 min-w-[200px] rounded-[14px] border border-line bg-surface p-1 shadow-pop animate-pop-in" style={{ left: pos.x, top: pos.y }}>
      {items.map((item, i) => (
        <div key={i}>
          {item.separatorBefore && <div className="my-1 h-px bg-line" />}
          <button
            role="menuitem"
            type="button"
            disabled={item.disabled}
            onClick={() => {
              onClose();
              item.onSelect();
            }}
            className={`flex w-full items-center gap-2.5 rounded-[9px] px-2.5 py-1.5 text-left text-[13px] outline-none focus-visible:bg-sunken focus-visible:outline-none hover:bg-sunken disabled:opacity-40 ${item.danger ? 'text-coral-ink' : 'text-fg'}`}
          >
            <span className="flex w-4 justify-center text-muted">{item.icon}</span>
            {item.label}
          </button>
        </div>
      ))}
    </div>
  );
}

/** Hook wiring a Menu to both a "more" button and right-click. */
export function useMenu() {
  const [state, setState] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null);
  const openAt = useCallback((x: number, y: number, items: MenuItem[]) => setState({ x, y, items }), []);
  const openFromButton = useCallback((el: HTMLElement, items: MenuItem[]) => {
    const r = el.getBoundingClientRect();
    setState({ x: r.right - 200, y: r.bottom + 4, items });
  }, []);
  const node = state ? <Menu anchor={{ x: state.x, y: state.y }} items={state.items} onClose={() => setState(null)} /> : null;
  return { openAt, openFromButton, node };
}
