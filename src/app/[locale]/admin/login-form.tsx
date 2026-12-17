"use client";
// The admin password form (feature 003, M12, M13, §Screens/Admin: password page). English only, no analytics.
import { useActionState, useId } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { adminLogin } from "./actions";

const MESSAGES = {
  wrong: "Wrong password.",
  tooMany: "Too many tries, wait a minute.",
} as const;

export function AdminLoginForm() {
  const id = useId();
  // useActionState: runs the Server Action, `pending` meanwhile, `result` = what it returned. On "ok" the action has
  // set the cookie and Next.js re-renders the page: the messages replace this form.
  const [result, action, pending] = useActionState(adminLogin, null);
  const error = result === "wrong" || result === "tooMany" ? MESSAGES[result] : null;

  return (
    <form action={action} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor={`${id}-password`} className="block text-sm font-medium">
          Password
        </label>
        <Input
          id={`${id}-password`}
          name="password"
          type="password"
          required
          autoComplete="current-password"
          autoFocus
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        {error && (
          <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Logging in…" : "Log in"}
        </Button>
      </div>
    </form>
  );
}
