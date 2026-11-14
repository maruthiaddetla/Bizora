"use client";

import { useState, useTransition } from "react";
import { searchNowAction } from "@/lib/ai/discovery/actions";

export function DiscoverySearchForm() {
  const [query, setQuery] = useState("");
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
          const result = await searchNowAction(query);
          if (result.ok) setMessage(result.message);
          else setError(result.message);
        });
      }}
    >
      <div>
        <label
          htmlFor="discovery-query"
          className="block text-sm font-medium text-foreground"
        >
          Search query (optional)
        </label>
        <input
          id="discovery-query"
          name="query"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="business for sale Hyderabad"
          className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
          disabled={pending}
        />
        <p className="mt-1 text-xs text-muted">
          Restricted to the active Hyderabad market. Uses configured official
          APIs only (Google CSE when set).
        </p>
      </div>
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-60"
      >
        {pending ? "Searching…" : "Search Now"}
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
