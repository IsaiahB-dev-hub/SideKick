"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/actions/auth";

export function AuthForm({
  action,
  submit,
  next,
  newPassword,
  fields = "both",
  agree,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  submit: string;
  next?: string;
  newPassword?: boolean;
  /** Which boxes to show: email and password, or just one of them. */
  fields?: "both" | "email" | "password";
  /** Sign-up only: a required "I'm 18+ and agree" box, shown above the button. */
  agree?: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  if (state?.message) return <p className="good">{state.message}</p>;
  return (
    <form action={formAction}>
      {next && <input type="hidden" name="next" value={next} />}
      {fields !== "password" && <>
        <label className="f" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required />
      </>}
      {fields !== "email" && <>
        <label className="f" htmlFor="password">{fields === "password" ? "New password" : "Password"}</label>
        <input id="password" name="password" type="password" autoComplete={newPassword ? "new-password" : "current-password"} minLength={newPassword ? 8 : undefined} required />
      </>}
      {agree && (
        <label className="chk sm mt16">
          <input type="checkbox" name="agree" value="1" required />
          <span>{agree}</span>
        </label>
      )}
      {state?.error && <p className="err" role="alert">{state.error}</p>}
      <button className="btn block mt16" disabled={pending}>{pending ? "One sec…" : submit}</button>
    </form>
  );
}
