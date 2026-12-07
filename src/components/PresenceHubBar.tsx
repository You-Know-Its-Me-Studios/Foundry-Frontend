import { useState } from "react";
import { Check, Copy, FileText, IdentificationCard, LinkSimple, Notebook } from "@/components/icons";
import { SurfaceHubBar } from "./SurfaceHubBar";

export type PresenceSection = "portfolio" | "card" | "links" | "proposals";

export function PresenceHubBar({ active }: { active: PresenceSection }) {
  return (
    <SurfaceHubBar
      label="Presence"
      ariaLabel="Presence views"
      items={[
        {
          label: "Portfolio",
          to: "/workspace/publishing",
          active: active === "portfolio",
          Icon: Notebook
        },
        {
          label: "Business Card",
          to: "/workspace/business-card",
          active: active === "card",
          Icon: IdentificationCard
        },
        {
          label: "Link-in-Bio",
          to: "/workspace/link-hub",
          active: active === "links",
          Icon: LinkSimple
        },
        {
          label: "Leads & Proposals",
          to: "/workspace/proposals",
          active: active === "proposals",
          Icon: FileText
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
