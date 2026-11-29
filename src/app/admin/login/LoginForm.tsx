'use client';
import { useActionState } from 'react';
import { login } from './actions';
import { noResetSubmit } from '@/components/useNoResetSubmit';

export function LoginForm() {
  const [state, action, pending] = useActionState(login, {});
  return (
    <form onSubmit={noResetSubmit(action)}>
      <div>
        <p className="eyebrow plain">Private portal</p>
        <h1 style={{ marginTop: 8 }}>Sign in</h1>
      </div>
      {state.error && <div className="adm-note danger" role="alert">{state.error}</div>}
      <div className="f"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="username" required autoFocus /></div>
      <div className="f"><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required /></div>
      <button className="adm-btn" style={{ height: 44 }} disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</button>
      <p style={{ fontSize: 12.5, color: 'var(--a-muted)' }}>For the site owner and authorised editors only. Sessions expire after 14 days.</p>
    </form>
  );
}
