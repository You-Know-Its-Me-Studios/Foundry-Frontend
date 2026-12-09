import { useEffect, type ReactNode } from "react";
import {
  ArrowRight,
  Briefcase,
  CheckCircle,
  GameController,
  Storefront
} from "@/components/icons";
import { Link } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { RequireSession } from "../components/ui";
import { usePerson } from "../app/state";
import { glintUrl } from "../domain/origins";

type ActionDoor = {
  id: string;
  title: string;
  description: string;
  cta: string;
  to?: string;
  href?: string;
  icon: ReactNode;
};

function buildDoors(): ActionDoor[] {
  return [
    {
      id: "project",
      title: "Start or Import a Project",
      description:
        "Create a project, import from GitHub, open collaborator roles, and launch an Alloy Hub.",
      cta: "New Project",
      to: "/projects/new",
      icon: <Briefcase size={22} aria-hidden="true" />
    },
    {
      id: "testing",
      title: "Run or Take a Test",
      description:
        "Post a build for 0%-fee human testing or take open tests to build your merit rank.",
      cta: "Open Tester Suite",
      to: "/testing",
      icon: <CheckCircle size={22} aria-hidden="true" />
    },
    {
      id: "store",
      title: "Publish a Product or Course",
      description:
        "List dev tools, asset packs, or courses with Package X-Ray inspection and direct payouts.",
      cta: "Open My Store",
      to: "/workspace/store",
      icon: <Storefront size={22} aria-hidden="true" />
    },
    {
      id: "glint",
      title: "Upload a Glint Build",
      description:
        "Ship an HTML5 or WebGL ZIP in Glint Studio with Brotli-11 delivery and cloud saves.",
      cta: "Open Glint Studio",
      href: glintUrl("/studio"),
      icon: <GameController size={22} aria-hidden="true" />
    }
  ];
}

function WelcomeOnboardingContent() {
  const person = usePerson();
  useEffect(() => {
    document.title = "Start on Foundry";
  }, []);

  const doors = buildDoors();
  const firstName = person?.name?.trim().split(/\s+/)[0] || "";

  return (
    <PageFrame className="welcome-onboarding-page">
      <style>{`
        .welcome-onboarding-shell {
          max-width: 960px;
          margin: 0 auto;
          padding: 24px 0 48px;
          display: grid;
          gap: 24px;
        }
        .welcome-onboarding-head {
          display: grid;
          gap: 8px;
          max-width: 640px;
        }
        .welcome-onboarding-head h1 {
          margin: 0;
          font-size: clamp(26px, 4vw, 36px);
          line-height: 1.15;
          letter-spacing: -0.02em;
        }
        .welcome-onboarding-head p {
          margin: 0;
          color: var(--muted);
          font-size: 15px;
          line-height: 1.5;
        }
        .welcome-onboarding-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
          gap: 14px;
        }
        .welcome-door-card {
          display: flex;
          flex-direction: column;
          gap: 10px;
          padding: 20px;
          border: 1px solid var(--line);
          border-radius: var(--radius-xl, var(--radius-lg));
          background: var(--surface-glass, var(--panel));
          color: var(--ink, var(--text));
          text-decoration: none;
          transition: border-color 150ms ease, background-color 150ms ease;
        }
        .welcome-door-card:hover,
        .welcome-door-card:focus-visible {
          border-color: var(--accent);
          background: var(--surface-2);
          color: var(--ink, var(--text));
          outline: none;
        }
        .welcome-door-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 40px;
          height: 40px;
          border-radius: var(--radius-lg);
          border: 1px solid var(--accent-border, var(--line));
          background: color-mix(in srgb, var(--accent) 12%, transparent);
          color: var(--accent);
        }
        .welcome-door-title {
          margin: 0;
          font-size: 17px;
          font-weight: 700;
          line-height: 1.25;
        }
        .welcome-door-desc {
          margin: 0;
          font-size: 14px;
          line-height: 1.5;
          color: var(--muted);
        }
        .welcome-door-cta {
          margin-top: auto;
          padding-top: 6px;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 14px;
          font-weight: 600;
          color: var(--accent);
        }
        .welcome-onboarding-foot {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px 24px;
          padding-top: 12px;
          border-top: 1px solid var(--line);
        }
      `}</style>

      <div className="welcome-onboarding-shell">
        <header className="welcome-onboarding-head">
          <h1>{firstName ? `Ready when you are, ${firstName}.` : "Pick a starting point."}</h1>
          <p>Jump straight into building, testing, publishing, or uploading a Glint build.</p>
        </header>

        <div className="welcome-onboarding-grid" role="list" aria-label="Starting actions">
          {doors.map(door =>
            door.href ? (
              <a key={door.id} className="welcome-door-card" href={door.href} role="listitem">
                <span className="welcome-door-icon">{door.icon}</span>
                <h2 className="welcome-door-title">{door.title}</h2>
                <p className="welcome-door-desc">{door.description}</p>
                <span className="welcome-door-cta">
                  {door.cta}
                  <ArrowRight size={15} aria-hidden="true" />
                </span>
              </a>
            ) : (
              <Link key={door.id} className="welcome-door-card" to={door.to!} role="listitem">
                <span className="welcome-door-icon">{door.icon}</span>
                <h2 className="welcome-door-title">{door.title}</h2>
                <p className="welcome-door-desc">{door.description}</p>
                <span className="welcome-door-cta">
                  {door.cta}
                  <ArrowRight size={15} aria-hidden="true" />
                </span>
              </Link>
            )
          )}
        </div>

        <footer className="welcome-onboarding-foot">
          <p className="muted small" style={{ margin: 0 }}>
            One account across Foundry, Alloy, Testing, and Glint.
          </p>
          <Link className="text-link" to="/workspace">
            Open Workspace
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
