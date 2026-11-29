'use client';
import { startTransition } from 'react';

/**
 * React 19 clears a form's fields after `<form action>` runs, which would wipe
 * someone's edits when the server reports a validation error. Submitting via
 * onSubmit keeps the fields as typed. The clicked button's name/value is kept.
 */
export function noResetSubmit(run: (fd: FormData) => void) {
  return (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const fd = new FormData(e.currentTarget, submitter);
    startTransition(() => run(fd));
  };
}
