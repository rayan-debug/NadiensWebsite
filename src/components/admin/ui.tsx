'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Icon } from '../Icon';

/* ---------------------------------------------------------------- toasts */
type Toast = { id: number; text: string; tone: 'ok' | 'error' };
const ToastCtx = createContext<(text: string, tone?: 'ok' | 'error') => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: 'ok' | 'error' = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'error' ? 6000 : 3500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => <div key={t.id} className={`toast ${t.tone === 'error' ? 'error' : ''}`}><Icon name={t.tone === 'error' ? 'info' : 'check'} />{t.text}</div>)}
      </div>
    </ToastCtx.Provider>
  );
}

/** Shows a toast for a ?saved=… or ?deleted=… flag set by a redirecting server action, then removes it from the URL. */
export function FlashFromUrl() {
  const toast = useToast();
  useEffect(() => {
    const u = new URL(window.location.href);
    const msg = u.searchParams.get('flash');
    if (msg) { toast(msg); u.searchParams.delete('flash'); window.history.replaceState(null, '', u); }
  }, [toast]);
  return null;
}

/* ---------------------------------------------------------------- confirm */
export function Modal({ title, children, onClose, footer, size }: { title: string; children: React.ReactNode; onClose: () => void; footer?: React.ReactNode; size?: 'sm' }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('button, input, select, textarea, a')?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); prev?.focus(); };
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${size ?? ''}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="modal-head"><h2>{title}</h2><button className="adm-btn ghost sm" onClick={onClose} aria-label="Close"><Icon name="close" /></button></div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

/**
 * A button that asks before doing something destructive. `action` is a server
 * action; extra hidden fields can be passed with `fields`.
 */
export function ConfirmButton({ action, fields, label, title, message, confirmLabel = 'Delete', className = 'adm-btn danger sm', icon }: {
  action: (fd: FormData) => void | Promise<void>; fields: Record<string, string | number>; label: React.ReactNode; title: string; message: React.ReactNode; confirmLabel?: string; className?: string; icon?: string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>{icon && <Icon name={icon} />}{label}</button>
      {open && (
        <Modal title={title} size="sm" onClose={() => setOpen(false)} footer={
          <form action={async (fd) => { setBusy(true); try { await action(fd); } finally { setBusy(false); setOpen(false); } }} style={{ display: 'flex', gap: 8 }}>
            {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
            <button type="button" className="adm-btn ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button className="adm-btn" style={{ background: 'var(--a-danger)', borderColor: 'var(--a-danger)' }} disabled={busy}>{busy ? 'Working…' : confirmLabel}</button>
          </form>
        }>
          <div style={{ fontSize: 14.5, color: 'var(--a-ink-2)' }}>{message}</div>
        </Modal>
      )}
    </>
  );
}

/* ---------------------------------------------------------------- dirty tracking */
/** Warns before leaving a page with unsaved edits. Returns [dirty, markDirty, markClean, formProps]. */
export function useDirty() {
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);
  return { dirty, markDirty: () => setDirty(true), markClean: () => setDirty(false), formProps: { onInput: () => setDirty(true), onChange: () => setDirty(true) } };
}

export interface ActionResult { ok: boolean; message?: string; errors?: Record<string, string>; id?: number; redirect?: string }

export function FieldError({ errors, name }: { errors?: Record<string, string>; name: string }) {
  return errors?.[name] ? <span className="err" id={`${name}-err`}>{errors[name]}</span> : null;
}
