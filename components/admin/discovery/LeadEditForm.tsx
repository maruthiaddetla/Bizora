"use client";

import { useState, useTransition } from "react";
import { updateLeadDetailsAction } from "@/lib/ai/discovery/actions";

export function LeadEditForm({
  leadId,
  initial,
}: {
  leadId: string;
  initial: {
    title: string;
    businessName: string;
    description: string;
    localityName: string;
    city: string;
    state: string;
    adminNotes: string;
    contactName: string;
    contactPhone: string;
    contactEmail: string;
  };
}) {
  const [form, setForm] = useState(initial);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function field(
    key: keyof typeof form,
    label: string,
    multiline = false,
  ) {
    const id = `lead-${key}`;
    const common = {
      id,
      name: key,
      value: form[key],
      disabled: pending,
      onChange: (
        e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
      ) => setForm((prev) => ({ ...prev, [key]: e.target.value })),
      className:
        "mt-1 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm",
    };
    return (
      <div key={key}>
        <label htmlFor={id} className="block text-sm font-medium text-foreground">
          {label}
        </label>
        {multiline ? (
          <textarea {...common} rows={4} />
        ) : (
          <input {...common} />
        )}
      </div>
    );
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        setMessage(null);
        setError(null);
        startTransition(async () => {
          const result = await updateLeadDetailsAction({
            leadId,
            ...form,
          });
          if (result.ok) setMessage(result.message);
          else setError(result.message);
        });
      }}
    >
      {field("title", "Title")}
      {field("businessName", "Business name")}
      {field("description", "Description", true)}
      {field("localityName", "Locality")}
      {field("city", "City")}
      {field("state", "State")}
      {field("adminNotes", "Admin notes", true)}
      {field("contactName", "Contact name (private)")}
      {field("contactPhone", "Contact phone (private)")}
      {field("contactEmail", "Contact email (private)")}
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-60"
      >
        {pending ? "Saving…" : "Save corrections"}
      </button>
      {message ? (
        <p className="text-sm text-emerald-700" role="status">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
