"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/actions/auth";

export function AuthForm({
  action,
  submit,
  next,
  newPassword,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  submit: string;
  next?: string;
  newPassword?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  if (state?.message) return <p className="good">{state.message}</p>;
  return (
    <form action={formAction}>
      {next && <input type="hidden" name="next" value={next} />}
      <label className="f" htmlFor="email">Email</label>
      <input id="email" name="email" type="email" autoComplete="email" required />
      <label className="f" htmlFor="password">Password</label>
      <input id="password" name="password" type="password" autoComplete={newPassword ? "new-password" : "current-password"} minLength={newPassword ? 8 : undefined} required />
      {state?.error && <p className="err" role="alert">{state.error}</p>}
      <button className="btn block mt16" disabled={pending}>{pending ? "One sec…" : submit}</button>
    </form>
  );
}
