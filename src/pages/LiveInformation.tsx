import { Link, useSearchParams } from "react-router-dom";
import { PageHead } from "../components/ui";
import { DataState } from "../components/ExpansionUI";
import { useExpansion } from "../app/expansion";
import { isDemoSite, isDemoMode } from "../services/api";
import { policyClient } from "../services/policies";
import type { PolicySection } from "../domain/policies";
import {
  POLICY_TITLES,
  COMMERCIAL_ACCESS_TITLE,
  policyDate,
  type PolicyKind,
} from "../domain/policies";
import { contact, pages, faq, type Section } from "../content/information-copy";
function SectionList({
  sections,
  nested = false,
}: {
  sections: Section[];
  nested?: boolean;
}) {
  return (
    <div className="prose-sections">
      {sections.map((s, i) => (
        <section key={s.id} id={s.id}>
          <span className="section-number" aria-hidden="true">
            {String(i + 1).padStart(2, "0")}
          </span>
          <div>
            {nested ? (
              <h3>{s.title}</h3>
            ) : (
              <h2>
                {s.title === "Foundry and These Terms"
                  ? "About These Terms"
                  : s.title}
              </h2>
            )}
            {s.body}
          </div>
        </section>
      ))}
    </div>
  );
}
function Contents({ sections }: { sections: { id: string; title: string }[] }) {
  return (
    <nav className="information-contents" aria-label="On This Page">
      {sections.map((s) => (
        <a key={s.id} href={`#${s.id}`}>
          {s.title === "Foundry and These Terms"
            ? "About These Terms"
            : s.title}
        </a>
      ))}
    </nav>
  );
}
function orderedPolicySections(kind: PolicyKind, sections: PolicySection[]) {
  if (kind === "commercial-access") return sections;
  const result = sections.filter((s) => s.id !== "marketplace"),
    marketplace = sections.find((s) => s.id === "marketplace");
  if (marketplace) {
    const anchor = result.findIndex(
      (s) => s.id === (kind === "terms" ? "commercial" : "payments"),
    );
    result.splice(anchor < 0 ? result.length : anchor + 1, 0, marketplace);
  }
  return result;
}
function PolicyPage({ kind }: { kind: PolicyKind }) {
  const [params] = useSearchParams(),
    version = params.get("version") || undefined,
    state = useExpansion(`policy:${kind}:${version}`, () =>
      policyClient.get(kind, version),
    );
  const p = state.data;
  return (
    <div className="container prose-page section">
      <PageHead title={POLICY_TITLES[kind]} />
      <DataState
        loading={state.loading}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {p && (
          <>
            <p className="policy-version">
              Effective {policyDate(p.effectiveAt)} · Version{" "}
              {p.publicVersion || p.version}
            </p>
            <Contents sections={orderedPolicySections(kind, p.sections)} />
            <SectionList
              sections={orderedPolicySections(kind, p.sections).map(
                (s: PolicySection) => ({
                  ...s,
                  body: s.paragraphs.map((text, i) => (
                    <p key={i}>
                      {text.includes(p.operator.contact)
                        ? text.split(p.operator.contact).map((part, j, all) => (
                            <span key={j}>
                              {part}
                              {j < all.length - 1 && (
                                <a href={`mailto:${p.operator.contact}`}>
                                  {p.operator.contact}
                                </a>
                              )}
                            </span>
                          ))
                        : text}
                    </p>
                  )),
                }),
              )}
            />
            <div className="actions">
              <Link
                className="text-link"
                to={kind === "terms" ? "/privacy" : "/terms"}
              >
                {kind === "terms" ? "Privacy Policy" : "Terms of Service"}
              </Link>
              <Link className="text-link" to="/guidelines">
                Community Guidelines
              </Link>
              <Link className="text-link" to="/marketplace/seller-agreement">
                Marketplace Seller Agreement
              </Link>
              {kind !== "commercial-access" && (
                <Link className="text-link" to="/commercial-access-agreement">
                  {COMMERCIAL_ACCESS_TITLE}
                </Link>
              )}
              {kind === "commercial-access" && (
                <Link className="text-link" to="/privacy">
                  Privacy Policy
                </Link>
              )}
              <Link className="text-link" to="/help">
                Help & FAQ
              </Link>
            </div>
          </>
        )}
      </DataState>
    </div>
  );
}
function HelpPage() {
  return (
    <div className="container prose-page section">
      <PageHead
        title="Help & FAQ"
        body="Practical answers for accounts, recruitment, collaboration, and support."
      />
      <Contents
        sections={faq}
      />
      {isDemoSite && (
        <aside className="demo-note">
          <strong>Demo Environment</strong>
          <p>
            Sample personas share a separate dataset. Recruitment, messages,
            purchases and payouts are simulations.
            Do not enter private information.{" "}
            <Link to="/preview">Preview Controls</Link>
          </p>
        </aside>
      )}
      <div className="faq-list">
        {faq
          .map((group) => (
            <section id={group.id} key={group.id}>
              <h2>{group.title}</h2>
              {group.items.map(([q, a]) => (
                <details key={q}>
                  <summary>{q}</summary>
                  {a}
                </details>
              ))}
            </section>
          ))}
      </div>
      <div className="actions">
        <Link className="button subtle" to="/how-it-works">
          How It Works
        </Link>
        <a className="text-link" href="mailto:youknowitsmestudios@gmail.com">
          Contact Support
        </a>
      </div>
    </div>
  );
}
export function LiveInformation({ page }: { page: string }) {
  if (page === "commercial-access-agreement")
    return <PolicyPage kind="commercial-access" />;
  if (page === "terms" || page === "privacy") return <PolicyPage kind={page} />;
  if (page === "help") return <HelpPage />;
  const c = pages[page] || pages.about;
  if (!isDemoMode && page === "how-it-works") {
    const groups = [
      {
        id: "creators",
        title: "For Project Creators",
        sections: c.sections.filter((s) =>
          ["prepare", "define", "find"].includes(s.id),
        ),
      },
      {
        id: "contributors",
        title: "For Contributors",
        sections: c.sections.filter((s) => ["profile", "apply"].includes(s.id)),
      },
      {
        id: "collaboration",
        title: "Once You Agree to Work Together",
        sections: c.sections.filter((s) =>
          ["agreement", "progress"].includes(s.id),
        ),
      },
    ];
    return (
      <div className="container prose-page section">
        <PageHead title={c.title} body={c.intro} />
        <Contents sections={groups} />
        <SectionList sections={c.sections.filter((s) => s.id === "choose")} />
        {groups.map((group) => (
          <section className="how-it-works-path" id={group.id} key={group.id}>
            <h2>{group.title}</h2>
            <SectionList sections={group.sections} nested />
          </section>
        ))}
      </div>
    );
  }
  return (
    <div className="container prose-page section">
      <PageHead title={c.title} body={c.intro} />
      <Contents sections={c.sections} />
      <SectionList sections={c.sections} />
      <div className="actions">
        <Link className="button" to="/projects">
          Explore Projects
        </Link>
        <Link className="text-link" to="/people">
          Find Collaborators
        </Link>
      </div>
    </div>
  );
}
