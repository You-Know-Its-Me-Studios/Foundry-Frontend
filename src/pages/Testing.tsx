import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowRight, Check, Flask, ShieldCheck } from "@/components/icons";
import { usePerson } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { PageHead } from "../components/ui";
import { glintUrl } from "../domain/origins";
import "../styles/toolkit-primitives.css";

const CORE_RULES = [
  {
    title: "0% Foundry Fee, Upfront Funding on Paid Tests",
    body: "Foundry takes $0. You set the bounty per tester. For paid requests, bounty funds are collected upfront before anyone claims a slot so testers never get stiffed (standard Stripe card processing passes through so Foundry neither profits nor loses on payouts)."
  },
  {
    title: "Merit-Ranked. Good Work Rises, Slop Gets Filtered Out",
    body: "Builders rate every test report, and testers rate every test brief. Deliver real repro steps, screen clips, and sharp friction notes to climb tiers and unlock higher-paying tests. Paste AI-generated filler or phone it in and your rank drops out of paid work."
  },
  {
    title: "You Get Out What You Put In",
    body: "Paid requests can filter for Proven, Trusted, or Top-Tier testers who earned their rank. Free ($0) requests are welcome anytime, but expect free-tier effort unless your build genuinely hooks people or you fund a bounty for proven testers."
  }
] as const;

const TARGETS = [
  {
    label: "Glint Playable Builds",
    detail: "Launch unpublished draft or published HTML5/WebGL builds inline with tamper-proof verified playtime and automatic crash attachment."
  },
  {
    label: "Web Apps",
    detail: "Test staging URLs and production flows with mandatory per-scenario notes, screen/voice clips, and captured environment specs."
  },
  {
    label: "TestFlight & Mobile APKs",
    detail: "Distribute TestFlight links or Package X-Ray inspected APK builds so testers see outbound hosts, permissions, and SHA-256 before installing."
  },
  {
    label: "Desktop ZIP Releases",
    detail: "Quarantined R2 uploads scanned statically by Package X-Ray before any tester can download, plus 1-click bug export to Alloy Kanban."
  }
] as const;

const MERIT_TIERS = [
  {
    tier: "Probation",
    access: "Locked out of paid tests until completing 3 open Free tests rated 4* or higher by distinct established creators."
  },
  {
    tier: "Unproven",
    access: "Default tier for verified accounts. Access to all open Free tests and Open-to-All paid bounties up to $5."
  },
  {
    tier: "Proven",
    access: "QualityScore 3.80+, 3+ completed passes across 2+ distinct creators, 80%+ completion rate. Unlocks Proven+ paid bounties."
  },
  {
    tier: "Trusted",
    access: "QualityScore 4.25+, 8+ completed passes, 90%+ completion rate. Unlocks Trusted+ bounties and 2-hour early access on $15+ tests."
  },
  {
    tier: "Top-Tier",
    access: "QualityScore 4.60+, 20+ completed passes, 95%+ completion rate, free Didit identity verified. Unlocks $25+ Top-Tier bounties and QA Proofline."
  }
] as const;

export function Testing({ create = false }: { create?: boolean }) {
  const person = usePerson();
  const [params] = useSearchParams();
  const target = params.get("target");
  const hubId = params.get("hubId");
  const glintGameId = params.get("glintGameId");

  useEffect(() => {
    document.title = create
      ? "Post a Test Request · Foundry Testing"
      : "Foundry Testing · 0% Platform Fee · Foundry";
  }, [create]);

  return (
    <PageFrame>
      <div className="studio-toolkit-root">
        <PageHead
          eyebrow="Foundry Testing · 0% Platform Fee"
          title="Real human playtests and app checks. Zero platform cut. Zero kid gloves."
          body="Stop paying $40 for bots and AI-scored checklists. Post your build, set your own payout per tester (or $0 for open community testing), and let a merit-ranked pool tear into it honestly."
          actions={
            <div className="toolkit-actions">
              <Link className="button" to={person ? "/workspace/testing" : "/register?next=%2Fworkspace%2Ftesting"}>
                {person ? "Open My Tests" : "Post a Test Request"}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <a className="button subtle" href="#testing-rules">
                Browse Open Tests
              </a>
            </div>
          }
        />

        {(create || hubId || glintGameId || target) && (
          <section className="toolkit-card" aria-label="Wave 2 rollout notice">
            <div className="toolkit-card-head">
              <div>
                <h2 style={{ margin: 0, fontSize: 19 }}>
                  {create ? "Test Request Setup Opens in Wave 2" : "Filtered Tester Pool Ready for Wave 2"}
                </h2>
                <p className="toolkit-card-sub">
                  {hubId
                    ? `Alloy Hub ${hubId} is ready to link for 1-click Kanban bug exports once Wave 2 opens.`
                    : glintGameId
                      ? `Glint build ${glintGameId} is ready for claim-scoped draft playtests and automatic crash capture once Wave 2 opens.`
                      : target === "glint"
                        ? "Glint browser playtest listings open in Wave 2 with tamper-proof verified playtime and crash capture."
                        : "The full 0%-fee Tester Suite backend, upfront Stripe bounty pools, and live claim workbench ship next in Wave 2."}
                </p>
              </div>
              <div className="toolkit-actions">
                <Link className="button subtle small" to="/try/package-xray">
                  Run Package X-Ray Now
                </Link>
                <a className="button subtle small" href={glintUrl("/studio")}>
                  Open Glint Studio
                </a>
              </div>
            </div>
          </section>
        )}

        <section id="testing-rules" className="toolkit-grid-3" aria-labelledby="testing-rules-heading">
          <h2 id="testing-rules-heading" className="sr-only">
            Core Testing Rules
          </h2>
          {CORE_RULES.map(rule => (
            <article key={rule.title} className="toolkit-card">
              <h3 style={{ margin: 0, fontSize: 18 }}>{rule.title}</h3>
              <p className="small muted" style={{ margin: 0, lineHeight: 1.6 }}>
                {rule.body}
              </p>
            </article>
          ))}
        </section>

        <section className="toolkit-card" aria-labelledby="testing-targets-heading">
          <div className="toolkit-card-head">
            <div>
              <h2 id="testing-targets-heading" style={{ display: "inline-flex", alignItems: "center", gap: 8, margin: 0 }}>
                <ShieldCheck size={20} aria-hidden="true" />
                Supported Build Targets
              </h2>
              <p className="toolkit-card-sub">
                Every binary upload is scanned by Package X-Ray and stays quarantined until inspection passes.
              </p>
            </div>
          </div>
          <div className="toolkit-grid-2">
            {TARGETS.map(item => (
              <div key={item.label} className="toolkit-doc-preview">
                <h3>{item.label}</h3>
                <p className="small muted" style={{ margin: 0, lineHeight: 1.55 }}>
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="toolkit-card" aria-labelledby="testing-tiers-heading">
          <div className="toolkit-card-head">
            <div>
              <h2 id="testing-tiers-heading" style={{ display: "inline-flex", alignItems: "center", gap: 8, margin: 0 }}>
                <Flask size={20} aria-hidden="true" />
                5-Tier Merit Ladder
              </h2>
              <p className="toolkit-card-sub">
                Tester Rank is earned from real builder ratings and completion reliability. It cannot be bought.
              </p>
            </div>
            <Link className="text-link" to="/roadmap">
              Track Wave 2 Launch <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 10 }}>
            {MERIT_TIERS.map(item => (
              <li key={item.tier} className="toolkit-doc-preview">
                <strong>{item.tier}</strong>
                <p className="small muted" style={{ margin: "4px 0 0", lineHeight: 1.5 }}>
                  {item.access}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </PageFrame>
  );
}

export function WorkspaceTesting() {
  useEffect(() => {
    document.title = "My Tests · Foundry";
  }, []);

  return (
    <PageFrame>
      <div className="studio-toolkit-root">
        <PageHead
          eyebrow="Workspace · Testing"
          title="My Tests"
          body="Track your merit rank, active test claims, hosted test requests, and direct 0%-fee Stripe payouts once Wave 2 opens."
          actions={
            <div className="toolkit-actions">
              <Link className="button" to="/testing">
                View Tester Suite Rules
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link className="button subtle" to="/workspace/billing">
                Check Payout Readiness
              </Link>
            </div>
          }
        />

        <section className="toolkit-grid-2" aria-label="Prepare for Wave 2 Testing">
          <article className="toolkit-card">
            <h2 style={{ margin: 0, fontSize: 19 }}>For Builders Running Tests</h2>
            <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8, fontSize: 14, lineHeight: 1.55 }}>
              <li>
                <Check size={14} aria-hidden="true" /> Upload a Glint build or prepare an APK/ZIP with{" "}
                <Link to="/try/package-xray">Package X-Ray</Link>.
              </li>
              <li>
                <Check size={14} aria-hidden="true" /> Link your Alloy Hub so accepted bug reports export to Kanban in one click.
              </li>
              <li>
                <Check size={14} aria-hidden="true" /> Choose $0 open community testing or fund paid bounties upfront at 0% Foundry fee.
              </li>
            </ul>
          </article>

          <article className="toolkit-card">
            <h2 style={{ margin: 0, fontSize: 19 }}>For Testers Earning Paid Bounties</h2>
            <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8, fontSize: 14, lineHeight: 1.55 }}>
              <li>
                <Check size={14} aria-hidden="true" /> Free ($0) tests require zero payout setup and build your merit rank immediately.
              </li>
              <li>
                <Check size={14} aria-hidden="true" /> Paid bounties use Foundry&apos;s unified Stripe Connect account under{" "}
                <Link to="/workspace/store">My Store</Link> and <Link to="/workspace/billing">Billing</Link>.
              </li>
              <li>
                <Check size={14} aria-hidden="true" /> Complete free Didit verification in{" "}
                <Link to="/workspace/security">Security</Link> to qualify for Top-Tier payouts and Proofline.
              </li>
            </ul>
          </article>
        </section>
      </div>
    </PageFrame>
  );
}
