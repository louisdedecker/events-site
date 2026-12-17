"use client";
// The feedback form (feature 003, M2–M10, §Screens/Feedback page). The checks happen on the server (sendFeedback):
// the form only shows what comes back: an error under each wrong field, "too many", or the thank-you message.
// The fields are controlled (useState) so they stay filled when the server answers with errors (M7).
import { useLocale, useTranslations } from "next-intl";
import { startTransition, useActionState, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { track } from "@/lib/analytics";
import type { SendFeedbackResult } from "@/lib/feedback/send";
import { FEEDBACK_LIMITS, FEEDBACK_TYPES, HONEYPOT_FIELD, type FeedbackErrorKey, type FeedbackField, type FeedbackType } from "@/lib/feedback/fields";
import { sendFeedback } from "./actions";

/** defaultEmail: the logged-in visitor's e-mail (M6), "" otherwise. */
export function FeedbackForm({ defaultEmail }: { defaultEmail: string }) {
  // "Send another message" (feedback-again) = a new round: the key gives a fresh form (empty fields, type venue)
  const [round, setRound] = useState(0);
  return <FeedbackRound key={round} defaultEmail={defaultEmail} onAgain={() => setRound((r) => r + 1)} />;
}

function FeedbackRound({ defaultEmail, onAgain }: { defaultEmail: string; onAgain: () => void }) {
  const t = useTranslations("feedback");
  const locale = useLocale();
  const id = useId();
  const [type, setType] = useState<FeedbackType>("venue");
  const [values, setValues] = useState({ venueName: "", venueCity: "", venueWebsite: "", message: "", email: defaultEmail });

  // useActionState: runs the Server Action, `pending` is true meanwhile, `result` = what it returned
  const [result, action, pending] = useActionState<SendFeedbackResult | null, FormData>(async (_previous, formData) => {
    const sent = await sendFeedback(locale, formData);
    if (sent.status === "ok") track("feedback-sent", { type: sent.type }); // never the e-mail, venue or message (M21)
    return sent;
  }, null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    // called by hand instead of <form action>: React would empty the form after a <form action>, and on errors the
    // fields must stay filled (M7)
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    track("feedback-submit", { type });
    startTransition(() => action(formData));
  }

  if (result?.status === "ok") {
    return (
      <div className="space-y-4">
        <p role="status" className="rounded-lg border border-primary/40 bg-primary/10 p-3 text-sm">
          {t("sent")}
        </p>
        <Button type="button" variant="outline" onClick={onAgain} data-track="feedback-again">
          {t("again")}
        </Button>
      </div>
    );
  }

  const errors = result?.status === "fieldErrors" ? result.fieldErrors : {};
  /** The text of a field's error, under the field ("2000 characters at most." uses the field's limit). */
  const errorText = (field: FeedbackField, key: FeedbackErrorKey) =>
    key === "tooLong" ? t("errors.tooLong", { max: FEEDBACK_LIMITS[field as keyof typeof FEEDBACK_LIMITS] }) : t(`errors.${key}`);

  /** Label + control + error: aria-invalid / aria-describedby tie the error to the field for screen readers. */
  const field = (name: FeedbackField, label: string, control: (props: FieldProps) => React.ReactNode, hint?: string) => {
    const error = errors[name];
    const inputId = `${id}-${name}`;
    const describedBy = [hint && `${inputId}-hint`, error && `${inputId}-error`].filter(Boolean).join(" ") || undefined;
    return (
      <div className="space-y-1.5">
        <label htmlFor={inputId} className="block text-sm font-medium">
          {label}
        </label>
        {control({ id: inputId, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy })}
        {hint && (
          <p id={`${inputId}-hint`} className="text-xs text-muted-foreground">
            {hint}
          </p>
        )}
        {error && (
          <p id={`${inputId}-error`} className="text-sm text-destructive">
            {errorText(name, error)}
          </p>
        )}
      </div>
    );
  };

  const text = (name: keyof typeof values) => ({
    name,
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setValues((v) => ({ ...v, [name]: e.target.value })),
  });
  const isVenue = type === "venue";
  const optional = ` (${t("optional")})`;

  return (
    // noValidate: the server checks the fields and shows its own messages, in the page's language (M7)
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor={`${id}-type`} className="block text-sm font-medium">
          {t("type")}
        </label>
        <input type="hidden" name="type" value={type} />
        <Select
          value={type}
          onValueChange={(v) => {
            setType(v as FeedbackType);
            track("feedback-type", { type: v });
          }}
        >
          <SelectTrigger id={`${id}-type`} className="w-full data-[size=default]:h-10">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper">
            {FEEDBACK_TYPES.map((v) => (
              <SelectItem key={v} value={v}>
                {t(`types.${v}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* M4: the venue fields only for "Suggest a venue" (not in the DOM otherwise: not sent) */}
      {isVenue && (
        <>
          {field("venueName", t("venueName"), (p) => <Input {...p} {...text("venueName")} autoComplete="organization" className="h-10" />)}
          {field("venueCity", t("venueCity") + optional, (p) => <Input {...p} {...text("venueCity")} autoComplete="address-level2" className="h-10" />)}
          {field("venueWebsite", t("venueWebsite") + optional, (p) => (
            <Input {...p} {...text("venueWebsite")} type="text" inputMode="url" placeholder="https://" autoComplete="url" spellCheck={false} className="h-10" />
          ))}
        </>
      )}

      {/* M5: optional for a venue suggestion, required for the other types */}
      {field("message", t("message") + (isVenue ? optional : ""), (p) => <Textarea {...p} {...text("message")} rows={5} className="min-h-28" />)}

      {field(
        "email",
        t("email") + optional,
        (p) => <Input {...p} {...text("email")} type="email" autoComplete="email" spellCheck={false} className="h-10" />,
        t("emailHint"),
      )}

      {/* M9: the honeypot. Off-screen (not display:none, which some robots skip), out of the tab order, hidden from
          screen readers; a person never fills it, a robot filling every field does */}
      <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
        <label>
          {t("honeypot")}
          <input type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>

      {(result?.status === "tooMany" || result?.status === "error") && (
        <p role="alert" className="text-sm text-destructive">
          {t(result.status)}
        </p>
      )}

      <div className="flex justify-end">
        <Button type="submit" disabled={pending} className="h-10 px-5">
          {pending ? t("sending") : t("send")}
        </Button>
      </div>
    </form>
  );
}

type FieldProps = { id: string; "aria-invalid"?: boolean; "aria-describedby"?: string };
