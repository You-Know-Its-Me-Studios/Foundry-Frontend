import { useEffect, useRef, useState, type SetStateAction } from "react";
import { usePerson } from "../app/state";
import { Field } from "./ui";

import "./hubs.css";

export const communityNameLimit = 100;
const communityDescriptionLimit = 4000;
/** Joining policies a non-member can act on from Explore. Invite-only Hubs are never listed. */
export const discoveryJoiningLabels = {
  public: "Open Joining",
  restricted: "Request to Join"
} as const;
type DraftValue = string | number | boolean | string[];
export function useActivePage() {
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  return active;
}
export function invitationDate(value: string) {
  return Number.isFinite(Date.parse(value))
    ? new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric"
      }).format(new Date(value))
    : "";
}
export function useCommunityDraft<T extends Record<string, DraftValue>>(route: string, initial: T) {
  const person = usePerson()!;
  const key = `foundry:alloy:community-draft:${person.id}:${route}`;
  const [restored] = useState(() => {
    try {
      const stored = localStorage.getItem(key);
      const saved = JSON.parse(stored || "null");
      if (saved === null) return { value: initial, error: "", stored };
      if (typeof saved !== "object" || Array.isArray(saved)) throw new Error("Invalid draft");
      const restored = { ...initial };
      for (const [field, fallback] of Object.entries(initial)) {
        const candidate = saved[field];
        if (
          Array.isArray(fallback)
            ? Array.isArray(candidate) && candidate.every(item => typeof item === "string")
            : typeof candidate === typeof fallback &&
              (typeof candidate !== "number" || Number.isFinite(candidate))
        )
          (restored as Record<string, DraftValue>)[field] = candidate;
      }
      return { value: restored, error: "", stored };
    } catch {
      return {
        value: initial,
        stored: null,
        error: "This browser could not restore your draft. Review the fields before continuing."
      };
    }
  });
  const [error, setError] = useState(restored.error);
  const [value, setValue] = useState<T>(restored.value);
  const lastStored = useRef(restored.stored);
  const current = useRef(value);
  current.current = value;
  function update(next: SetStateAction<T>) {
    const updated = typeof next === "function" ? next(current.current) : next;
    current.current = updated;
    setValue(updated);
    try {
      const serialized = JSON.stringify(updated);
      localStorage.setItem(key, serialized);
      lastStored.current = serialized;
      setError("");
    } catch {
      setError("This browser could not save your draft. Keep this page open until you finish.");
    }
  }
  function matches(expected: T) {
    return JSON.stringify(current.current) === JSON.stringify(expected);
  }
  function updateIfUnchanged(next: T, expected: T) {
    if (!matches(expected)) return false;
    try {
      if (localStorage.getItem(key) !== lastStored.current) {
        setError("This draft changed in another tab. Reload to use the latest answers.");
        return false;
      }
    } catch {
      // With browser storage unavailable, retain the in-memory draft and its existing warning.
    }
    update(next);
    return true;
  }
  function clear(expected: T = current.current) {
    try {
      if (matches(expected) && localStorage.getItem(key) === JSON.stringify(expected))
        localStorage.removeItem(key);
    } catch {
      setError("Your changes were saved, but this browser could not clear the local draft.");
    }
  }
  return { value, update, clear, matches, updateIfUnchanged, error };
}

export function detailsErrors(name: string, description: string) {
  return {
    name: !name.trim()
      ? "Enter a name."
      : name.trim().length > communityNameLimit
        ? `Use ${communityNameLimit} characters or fewer for the name.`
        : "",
    description:
      description.length > communityDescriptionLimit
        ? `Use ${communityDescriptionLimit} characters or fewer for the description.`
        : ""
  };
}
export function DetailsFields({
  name,
  description,
  descriptionLabel,
  update,
  errors,
  rows = 3
}: {
  name: string;
  description: string;
  descriptionLabel: string;
  update: (field: "name" | "description", value: string) => void;
  errors: { name: string; description: string };
  rows?: number;
}) {
  return (
    <>
      <Field label="Hub Name">
        <input
          required
          maxLength={communityNameLimit}
          value={name}
          onChange={event => update("name", event.target.value)}
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? "space-name-error" : undefined}
        />
      </Field>
      {errors.name && (
        <p id="space-name-error" role="alert" className="alloy-error-text">
          {errors.name}
        </p>
      )}
      <Field label={descriptionLabel}>
        <textarea
          rows={rows}
          maxLength={communityDescriptionLimit}
          value={description}
          onChange={event => update("description", event.target.value)}
          aria-invalid={!!errors.description}
          aria-describedby={errors.description ? "space-description-error" : undefined}
        />
      </Field>
      {errors.description && (
        <p id="space-description-error" role="alert" className="alloy-error-text">
          {errors.description}
        </p>
      )}
    </>
  );
}
