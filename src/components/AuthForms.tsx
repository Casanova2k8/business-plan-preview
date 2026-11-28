"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signUp } from "@/app/actions";
import { MIN_PASSWORD, type FormState } from "@/lib/login";

function Field({ id, label, ...input }: { id: string; label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      <input id={id} name={id} required className="input mt-1.5" {...input} />
    </div>
  );
}

function Error({ state }: { state: FormState }) {
  return state.error ? <p role="alert" className="alert">{state.error}</p> : null;
}

export function SignInForm() {
  const [state, action, pending] = useActionState(signIn, {});
  return (
    <form action={action} className="space-y-4">
      <Error state={state} />
      <Field id="email" label="Email" type="email" autoComplete="email" defaultValue={state.fields?.email} />
      <Field id="password" label="Password" type="password" autoComplete="current-password" />
      <button type="submit" disabled={pending} className="btn btn-primary w-full">{pending ? "Signing in…" : "Sign in"}</button>
      <p className="text-center text-sm text-muted">
        New here? <Link href="/signup" className="link">Create an account</Link>
      </p>
    </form>
  );
}

export function SignUpForm() {
  const [state, action, pending] = useActionState(signUp, {});
  return (
    <form action={action} className="space-y-4">
      <Error state={state} />
      <Field id="name" label="Your name" autoComplete="name" defaultValue={state.fields?.name} />
      <Field id="email" label="Email" type="email" autoComplete="email" defaultValue={state.fields?.email} />
      <Field id="password" label="Password" type="password" autoComplete="new-password" minLength={MIN_PASSWORD} aria-describedby="password-hint" />
      <p id="password-hint" className="-mt-2 text-xs text-muted">At least {MIN_PASSWORD} characters.</p>
      <Field id="confirm" label="Confirm password" type="password" autoComplete="new-password" minLength={MIN_PASSWORD} />
      <button type="submit" disabled={pending} className="btn btn-primary w-full">{pending ? "Creating account…" : "Create account"}</button>
      <p className="text-center text-sm text-muted">
        Already have an account? <Link href="/login" className="link">Sign in</Link>
      </p>
    </form>
  );
}
