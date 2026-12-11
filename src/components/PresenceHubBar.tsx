import { useState } from "react";
import { Check, Copy, IdentificationCard, LinkSimple, Notebook, UserCircle } from "@/components/icons";
import { SurfaceHubBar } from "./SurfaceHubBar";

export type PresenceSection = "profile" | "portfolio" | "card" | "links";

export function PresenceHubBar({ active }: { active: PresenceSection }) {
  return (
    <SurfaceHubBar
      label="Profile & Links"
      ariaLabel="Profile and Links views"
      items={[
        {
          label: "Profile & Resume",
          to: "/workspace/profile",
          active: active === "profile",
          Icon: UserCircle
        },
        {
          label: "Portfolio",
          to: "/workspace/publishing",
          active: active === "portfolio",
          Icon: Notebook
        },
        {
          label: "Business Card",
          to: "/business-card",
          active: active === "card",
          Icon: IdentificationCard
        },
        {
          label: "Link-in-Bio",
          to: "/workspace/link-hub",
          active: active === "links",
          Icon: LinkSimple
        }
      ]}
    />
  );
}

export function CopyTextButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="button subtle small"
      style={{ whiteSpace: "nowrap" }}
      onClick={() => {
        void navigator.clipboard?.writeText(value).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1800);
        });
      }}
    >
      {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
      <span>{copied ? "Copied" : label}</span>
    </button>
  );
}
