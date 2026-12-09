import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Briefcase,
  GameController,
  IdentificationCard,
  Sparkle,
  Storefront,
  UsersThree
} from "@/components/icons";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { ErrorBox, RequireSession } from "../components/ui";
import { InlineLoader } from "../components/loading/Loaders";
import { useApp, usePerson } from "../app/state";
import { request } from "../services/api";
import { alloyPath, glintUrl } from "../domain/origins";
import { useAmityAvailability } from "../amity/amityWidgetStore";

type HeardFromOption =
  | "reddit"
  | "hacker-news"
  | "discord"
  | "x-bluesky"
  | "youtube-twitch"
  | "friend-card"
  | "search-ai";

const HEARD_FROM_CHIPS: { value: HeardFromOption; label: string }[] = [
  { value: "reddit", label: "Reddit" },
  { value: "hacker-news", label: "Hacker News" },
  { value: "discord", label: "Discord" },
  { value: "x-bluesky", label: "X / Bluesky" },
  { value: "youtube-twitch", label: "YouTube / Twitch" },
  { value: "friend-card", label: "Friend / Card" },
  { value: "search-ai", label: "Search / AI" }
];

type GoalOption = {
  id: string;
  title: string;
  description: string;
  cta: string;
  goals: string[];
  destination: string;
  external?: boolean;
  secondary?: { label: string; href: string };
  icon: ReactNode;
};

function buildGoalOptions(): GoalOption[] {
  const alloyPulse = alloyPath("/alloy/pulse");
  const glintStudio = glintUrl("/studio");
  const glintArcade = glintUrl("/");
  return [
    {
      id: "business-card",
      title: "Business Card & Profile",
      description:
        "Design a 3D digital business card with a live QR link, vCard, and 300-DPI print PDF.",
      cta: "Open Card Studio",
      goals: ["business-card", "community", "amity"],
      destination: "/business-card",
      icon: <IdentificationCard size={24} aria-hidden="true" />
    },
    {
      id: "launch-project",
      title: "Projects",
      description:
        "Publish what you are building, import from a GitHub repo, and open collaborator roles.",
      cta: "Start a Project",
      goals: ["launch-project", "business-card", "community", "amity"],
      destination: "/projects/new",
      icon: <Briefcase size={24} aria-hidden="true" />
    },
    {
      id: "sell",
      title: "Storefront",
      description:
        "Publish free or paid tools, assets, and games with Package X-Ray inspection.",
      cta: "Open My Store",
      goals: ["sell", "business-card", "amity"],
      destination: "/workspace/store",
      icon: <Storefront size={24} aria-hidden="true" />
    },
    {
      id: "community",
      title: "Alloy Pulse & Hubs",
      description:
        "Share build logs on Pulse and collaborate in Hubs with Rooms, Kanban boards, and Workbench.",
      cta: "Open Alloy Pulse",
      goals: ["community", "business-card", "amity"],
      destination: alloyPulse,
      external: /^https?:\/\//.test(alloyPulse),
      icon: <UsersThree size={24} aria-hidden="true" />
    },
    {
      id: "glint",
      title: "Glint",
      description:
        "Publish playable web builds in Glint Studio or play browser games in the arcade.",
      cta: "Open Glint Studio",
      goals: ["glint", "community", "amity"],
      destination: glintStudio,
      external: /^https?:\/\//.test(glintStudio),
      secondary: { label: "Browse Glint Arcade", href: glintArcade },
      icon: <GameController size={24} aria-hidden="true" />
    }
  ];
}

function WelcomeOnboardingContent() {
  const person = usePerson();
  const { resources } = useApp();
  const amity = useAmityAvailability("foundry");
  const navigate = useNavigate();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [heardFrom, setHeardFrom] = useState<HeardFromOption | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [failedOption, setFailedOption] = useState<GoalOption | null>(null);

  useEffect(() => {
    document.title = "Welcome to Foundry";
  }, []);

  const options = buildGoalOptions();
  const firstName = person?.name?.trim().split(/\s+/)[0] || "";

  const go = (destination: string, external?: boolean) => {
    if (external) window.location.assign(destination);
    else navigate(destination);
  };

  const choose = async (option: GoalOption) => {
    if (pendingId) return;
    setPendingId(option.id);
    setError(null);
    setFailedOption(null);
    try {
      await request("/workspace/onboarding-plan", "POST", {
        goals: option.goals,
        primaryGoal: option.id,
        ...(heardFrom ? { heardFrom } : {})
      });
      void resources.invalidate(key => key.startsWith("next-steps:"));
      go(option.destination, option.external);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure
          : new Error("Could not save your onboarding goal. You can still continue directly.")
      );
      setFailedOption(option);
      setPendingId(null);
    }
  };

  return (
    <PageFrame className="welcome-onboarding-page">
      <style>{`
        .welcome-onboarding-shell {
          max-width: 960px;
          margin: 0 auto;
          padding: 24px 0 48px;
          display: grid;
          gap: 28px;
        }
        .welcome-onboarding-head {
          display: grid;
          gap: 10px;
          max-width: 680px;
        }
        .welcome-onboarding-head h1 {
          margin: 0;
          font-size: clamp(28px, 4vw, 40px);
          line-height: 1.12;
          letter-spacing: -0.02em;
        }
        .welcome-onboarding-head p {
          margin: 0;
          color: var(--muted);
          font-size: 16px;
          line-height: 1.55;
        }
        .welcome-onboarding-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
          gap: 16px;
        }
        .welcome-goal-card {
          display: flex;
          flex-direction: column;
          gap: 12px;
          padding: 22px;
          border: 1px solid var(--line);
          border-radius: var(--radius-xl, var(--radius-lg));
          background: var(--surface-glass, var(--panel));
          box-shadow: var(--specular-top), var(--shadow-card);
          text-align: left;
          color: var(--ink, var(--text));
          cursor: pointer;
          transition: transform 160ms ease, border-color 160ms ease, box-shadow 160ms ease;
        }
        .welcome-goal-card:hover:not(:disabled),
        .welcome-goal-card:focus-visible:not(:disabled) {
          transform: translateY(-2px);
          border-color: var(--accent);
          box-shadow: var(--specular-top), var(--shadow-float, var(--shadow-card));
          outline: none;
        }
        .welcome-goal-card:disabled {
          opacity: 0.7;
          cursor: wait;
        }
        .welcome-goal-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }
        .welcome-goal-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 44px;
          height: 44px;
          border-radius: var(--radius-lg);
          border: 1px solid var(--accent-border, var(--line));
          background: color-mix(in srgb, var(--accent) 12%, transparent);
          color: var(--accent);
          flex: none;
        }
        .welcome-goal-badge {
          font-size: 12px;
          font-weight: 600;
          color: var(--muted);
          padding: 4px 10px;
          border-radius: var(--radius-pill, 999px);
          border: 1px solid var(--line);
          background: var(--surface-2, transparent);
        }
        .welcome-goal-title {
          margin: 0;
          font-size: 18px;
          font-weight: 700;
          line-height: 1.25;
        }
        .welcome-goal-desc {
          margin: 0;
          font-size: 14px;
          line-height: 1.5;
          color: var(--muted);
        }
        .welcome-goal-cta {
          margin-top: auto;
          padding-top: 8px;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 14px;
          font-weight: 600;
          color: var(--accent);
        }
        .welcome-goal-wrap {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .welcome-heard-from {
          display: grid;
          gap: 10px;
          padding: 16px 18px;
          border: 1px solid var(--line);
          border-radius: var(--radius-lg);
          background: var(--surface-2, transparent);
        }
        .welcome-heard-from-label {
          margin: 0;
          font-size: 13px;
          font-weight: 600;
          color: var(--muted);
        }
        .welcome-heard-chips {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }
        .welcome-heard-chip {
          display: inline-flex;
          align-items: center;
          min-height: 34px;
          padding: 0 12px;
          border: 1px solid var(--line);
          border-radius: var(--radius-pill, 999px);
          background: var(--panel, transparent);
          color: var(--ink, var(--text));
          font: 500 13px/1 var(--font-sans);
          cursor: pointer;
          transition: border-color 140ms ease, background-color 140ms ease, color 140ms ease;
        }
        .welcome-heard-chip:hover {
          border-color: var(--accent);
        }
        .welcome-heard-chip[aria-pressed="true"] {
          border-color: var(--accent);
          background: color-mix(in srgb, var(--accent) 16%, transparent);
          color: var(--accent);
          font-weight: 600;
        }
        .welcome-onboarding-foot {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px 24px;
          padding-top: 8px;
          border-top: 1px solid var(--line);
        }
      `}</style>

      <div className="welcome-onboarding-shell">
        <header className="welcome-onboarding-head">
          <p className="eyebrow" style={{ display: "inline-flex", alignItems: "center", gap: 6, margin: 0 }}>
            <Sparkle size={15} aria-hidden="true" />
            Get Started
          </p>
          <h1>
            {firstName ? `Welcome to Foundry, ${firstName}.` : "Welcome to Foundry."}
          </h1>
          <p>
            Choose where to start. Your workspace checklist updates to match.
          </p>
        </header>

        {error && (
          <div className="content-stack" style={{ gap: 10 }}>
            <ErrorBox error={error} />
            {failedOption && (
              <div className="actions">
                <button
                  type="button"
                  className="button small"
                  onClick={() => go(failedOption.destination, failedOption.external)}
                >
                  Continue to {failedOption.cta}
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        )}

        <div className="welcome-onboarding-grid" role="list" aria-label="Choose your first goal">
          {options.map(option => {
            const busy = pendingId === option.id;
            return (
              <div className="welcome-goal-wrap" key={option.id} role="listitem">
                <button
                  type="button"
                  className="welcome-goal-card"
                  disabled={pendingId !== null}
                  onClick={() => void choose(option)}
                >
                  <div className="welcome-goal-top">
                    <span className="welcome-goal-icon">{option.icon}</span>
                  </div>
                  <h2 className="welcome-goal-title">{option.title}</h2>
                  <p className="welcome-goal-desc">{option.description}</p>
                  <span className="welcome-goal-cta">
                    {busy ? (
                      <InlineLoader size={14} label="Setting up your workspace…" />
                    ) : (
                      <>
                        {option.cta}
                        <ArrowRight size={16} aria-hidden="true" />
                      </>
                    )}
                  </span>
                </button>
                {option.secondary && (
                  <a
                    className="text-link small"
                    href={option.secondary.href}
                    style={{ alignSelf: "flex-start", paddingLeft: 6 }}
                  >
                    {option.secondary.label}
                  </a>
                )}
              </div>
            );
          })}
        </div>

        <section className="welcome-heard-from" aria-label="How did you hear about Foundry?">
          <p className="welcome-heard-from-label">
            How did you hear about Foundry? <span className="muted">(Optional)</span>
          </p>
          <div className="welcome-heard-chips" role="group" aria-label="Referral source">
            {HEARD_FROM_CHIPS.map(chip => {
              const selected = heardFrom === chip.value;
              return (
                <button
                  key={chip.value}
                  type="button"
                  className="welcome-heard-chip"
                  aria-pressed={selected}
                  disabled={pendingId !== null}
                  onClick={() => setHeardFrom(current => (current === chip.value ? null : chip.value))}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </section>

        <footer className="welcome-onboarding-foot">
          <p className="muted small" style={{ margin: 0 }}>
            {amity.enabled
              ? "Included on Free: PDF & Word resume export, 3D Business Card Studio, Amity AI credits, and 5 Glint hours/month."
              : "Included on Free: PDF & Word resume export, 3D Business Card Studio, and 5 Glint hours/month."}
          </p>
          <Link className="text-link" to="/workspace">
            Skip to Workspace Overview
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </footer>
      </div>
    </PageFrame>
  );
}

export function WelcomeOnboarding() {
  return (
    <RequireSession>
      <WelcomeOnboardingContent />
    </RequireSession>
  );
}
