"use client";

import { useActionState } from "react";
import { deleteAccountAction, type DeleteState } from "@/lib/actions/account";

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState<DeleteState, FormData>(deleteAccountAction, undefined);
  return (
    <form action={action} className="card mt16">
      <label className="sm" htmlFor="confirm"><b>Type DELETE to confirm</b></label>
      <input id="confirm" name="confirm" autoComplete="off" autoCapitalize="characters" spellCheck={false} className="mt8" placeholder="DELETE" required />
      {state?.error && <p className="err" role="alert">{state.error}</p>}
      <button className="btn warn block mt16" disabled={pending}>{pending ? "Deleting…" : "Delete my account forever"}</button>
    </form>
  );
}
