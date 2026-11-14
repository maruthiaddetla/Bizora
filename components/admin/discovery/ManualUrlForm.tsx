"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { submitManualUrlAction } from "@/lib/ai/discovery/actions";

export function ManualUrlForm() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        setMessage(null);
        setError(null);
        startTransition(async () => {
          const result = await submitManualUrlAction({ url, notes });
          if (result.ok) {
            setMessage(result.message);
            setUrl("");
            setNotes("");
            if (result.leadId) {
              router.push(`/admin/ai/discovery/leads/${result.leadId}`);
            }
          } else {
            setError(result.message);
          }
        });
      }}
    >
      <div>
        <label
          htmlFor="manual-url"
          className="block text-sm font-medium text-foreground"
        >
          Source URL
        </label>
        <input
          id="manual-url"
          name="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://www.instagram.com/reel/…"
          className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
          disabled={pending}
          required
        />
      </div>
      <div>
        <label
          htmlFor="manual-notes"
          className="block text-sm font-medium text-foreground"
        >
          Notes / pasted source text (for extraction)
        </label>
        <textarea
          id="manual-notes"
          name="notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={4}
          className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
          disabled={pending}
          placeholder="Paste publicly available caption or notes. Do not paste private group content obtained by bypassing access controls."
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-60"
      >
        {pending ? "Submitting…" : "Submit URL"}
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
