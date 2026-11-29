'use client';
import { createContext, useActionState, useContext, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useDirty, useToast, type ActionResult } from './ui';
import { Icon } from '../Icon';
import { noResetSubmit } from '../useNoResetSubmit';

interface Ctx { errors?: Record<string, string>; pending: boolean; dirty: boolean }
const FormCtx = createContext<Ctx>({ pending: false, dirty: false });
export const useFormCtx = () => useContext(FormCtx);

/**
 * Wraps a CMS form: runs the server action, shows the result as a toast,
 * highlights invalid fields, warns about unsaved changes and moves to the
 * edit page after creating something new.
 */
export function EntityForm({ action, children, className = 'adm-form', id, onSaved }: {
  action: (prev: ActionResult, fd: FormData) => Promise<ActionResult>;
  children: React.ReactNode; className?: string; id?: string; onSaved?: (r: ActionResult) => void;
}) {
  const [state, run, pending] = useActionState(action, { ok: false });
  const toast = useToast();
  const router = useRouter();
  const { dirty, markClean, formProps } = useDirty();
  const last = useRef(state);

  useEffect(() => {
    if (state === last.current) return;
    last.current = state;
    if (state.ok) {
      markClean();
      if (state.message) toast(state.message);
      onSaved?.(state);
      if (state.redirect) router.replace(state.redirect);
      else router.refresh();
    } else if (state.message || state.errors) {
      toast(state.message ?? 'Please check the form.', 'error');
      const first = state.errors && Object.keys(state.errors)[0];
      if (first) document.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    }
  }, [state, toast, router, markClean, onSaved]);

  return (
    <FormCtx.Provider value={{ errors: state.ok ? undefined : state.errors, pending, dirty }}>
      <form onSubmit={noResetSubmit(run)} className={className} id={id} {...formProps} noValidate>{children}</form>
    </FormCtx.Provider>
  );
}

export function Err({ name }: { name: string }) {
  const { errors } = useFormCtx();
  return errors?.[name] ? <span className="err" role="alert">{errors[name]}</span> : null;
}

/** Publish controls. The clicked button's `status` value is submitted with the form. */
export function PublishBar({ status, previewHref, presentHref, extra }: { status: 'draft' | 'published' | 'archived' | null; previewHref?: string | null; presentHref?: string | null; extra?: React.ReactNode }) {
  const { pending, dirty } = useFormCtx();
  return (
    <div className="adm-panel">
      <div className="adm-panel-head">
        <h2>Publishing</h2>
        {status ? <span className={`pill ${status}`}>{status === 'published' ? 'Live' : status === 'archived' ? 'Archived' : 'Draft'}</span> : <span className="pill">New</span>}
      </div>
      <div className="adm-panel-body" style={{ display: 'grid', gap: 10 }}>
        <p className={`help`} style={{ fontSize: 12.5, color: dirty ? 'var(--a-warn)' : 'var(--a-muted)' }}>{pending ? 'Saving…' : dirty ? 'You have unsaved changes.' : 'All changes saved.'}</p>
        {status === 'published' ? (
          <>
            <button className="adm-btn accent" name="status" value="published" disabled={pending}><Icon name="check" /> Update live version</button>
            <button className="adm-btn ghost" name="status" value="draft" disabled={pending}>Unpublish (back to draft)</button>
          </>
        ) : (
          <>
            <button className="adm-btn accent" name="status" value="published" disabled={pending}>Publish</button>
            <button className="adm-btn ghost" name="status" value={status === 'archived' ? 'archived' : 'draft'} disabled={pending}>{status === 'archived' ? 'Save (stay archived)' : 'Save draft'}</button>
          </>
        )}
        {status && status !== 'archived' && <button className="adm-btn ghost sm" name="status" value="archived" disabled={pending}>Archive</button>}
        {(previewHref || presentHref) && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
            {previewHref && <a className="adm-btn ghost sm" href={previewHref} target="_blank" rel="noopener"><Icon name="external" /> {status === 'published' ? 'View live' : 'Preview'}</a>}
            {presentHref && <a className="adm-btn ghost sm" href={presentHref} target="_blank" rel="noopener"><Icon name="present" /> Present</a>}
          </div>
        )}
        {extra}
      </div>
    </div>
  );
}
