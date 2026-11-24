import { useEffect } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import "./foundry-information.css";
import { PageHead } from "../components/ui";
import { DataState } from "../components/ExpansionUI";
import { useExpansion } from "../app/expansion";

import { HowItWorks } from "./HowItWorks";
import { policyClient } from "../services/policies";
import type { PolicySection } from "../domain/policies";
import {
  POLICY_TITLES,
  COMMERCIAL_ACCESS_TITLE,
  policyDate,
  type PolicyKind
} from "../domain/policies";
import { contact, pages, faq, type Section } from "../content/information-copy";
import { legalContactEmail, supportContactEmail, policyContactText } from "../content/legal-contact";
import { renderLinkedText } from "../components/ui/linked-text";
function policyContactLinks(text: string, recordedContact: string) {
  const contacts = [legalContactEmail, supportContactEmail];
  const currentText = policyContactText(text, recordedContact);
  return renderLinkedText(currentText, { allowedEmails: contacts });
}
function SectionList({ sections }: { sections: Section[] }) {
  return (
    <div className="prose-sections">
      {sections.map((s, i) => (
        <section key={s.id} id={s.id}>
          <span className="section-number" aria-hidden="true">
            {String(i + 1).padStart(2, "0")}
          </span>
          <div>
            <h2>{s.title === "Foundry and These Terms" ? "About These Terms" : s.title}</h2>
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
      {sections.map(s => (
        <a key={s.id} href={`#${s.id}`}>
          {s.title === "Foundry and These Terms" ? "About These Terms" : s.title}
        </a>
      ))}
    </nav>
  );
}
function orderedPolicySections(kind: PolicyKind, sections: PolicySection[]) {
  if (kind === "commercial-access") return sections;
  const result = sections.filter(s => s.id !== "marketplace"),
    marketplace = sections.find(s => s.id === "marketplace");
  if (marketplace) {
    const anchor = result.findIndex(s => s.id === (kind === "terms" ? "commercial" : "payments"));
    result.splice(anchor < 0 ? result.length : anchor + 1, 0, marketplace);
  }
  return result;
}
function PolicyPage({ kind }: { kind: PolicyKind }) {
  const [params] = useSearchParams(),
    version = params.get("version") || undefined,
    state = useExpansion(`policy:${kind}:${version}`, () => policyClient.get(kind, version));
  const p = state.data;
  return (
    <PageFrame className="prose-page">
      <PageHead title={POLICY_TITLES[kind]} />
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {p && (
          <>
            <p className="policy-version">
              Effective {policyDate(p.effectiveAt)} · Version {p.publicVersion || p.version}
            </p>
            {(p.contactDisplayCorrected || (p.operator.contact !== legalContactEmail && p.operator.contact !== supportContactEmail)) && (
              <p className="small">
                Contact details below use Foundry’s current inboxes. This contact-corrected
                display does not record a new acceptance. Downloaded agreement copies identify
                any administrative corrections.
              </p>
            )}
            <Contents sections={orderedPolicySections(kind, p.sections)} />
            <SectionList
              sections={orderedPolicySections(kind, p.sections).map((s: PolicySection) => ({
                ...s,
                body: s.paragraphs.map((text, i) => (
                  <p key={i}>
                    {policyContactLinks(text, p.operator.contact)}
                  </p>
                ))
              }))}
            />
            <div className="actions">
              <Link
                className="text-link"
                to={kind === "terms" ? "/privacy" : "/terms"}
                target="_blank"
                rel="noopener noreferrer"
              >
                {kind === "terms" ? "Privacy Policy" : "Terms of Service"}
              </Link>
              <Link
                className="text-link"
                to="/guidelines"
                target="_blank"
                rel="noopener noreferrer"
              >
                Community Guidelines
              </Link>
              <Link
                className="text-link"
                to="/marketplace/seller-agreement"
                target="_blank"
                rel="noopener noreferrer"
              >
                Marketplace Seller Agreement
              </Link>
              {kind !== "commercial-access" && (
                <Link
                  className="text-link"
                  to="/commercial-access-agreement"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {COMMERCIAL_ACCESS_TITLE}
                </Link>
              )}
              {kind === "commercial-access" && (
                <Link
                  className="text-link"
                  to="/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Privacy Policy
                </Link>
              )}
              <Link className="text-link" to="/help" target="_blank" rel="noopener noreferrer">
                Help & FAQ
              </Link>
            </div>
          </>
        )}
      </DataState>
    </PageFrame>
  );
}
function HelpPage() {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const selected =
    faq.find(group => group.id === params.get("topic")) ||
    faq.find(group => `#${group.id}` === location.hash) ||
    faq[0];
  useEffect(() => {
    if (!location.hash) return;
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [location.hash]);
  return (
    <PageFrame className="help-page">
      <PageHead
        title="Help & Support"
        body="Find answers about your account, projects, learning and purchases."
        variant="operational"
      />

      <label className="help-topic-select">
        Help Topic
        <select
          value={selected.id}
          onChange={event => {
            const next = new URLSearchParams(params);
            next.set("topic", event.target.value);
            setParams(next);
          }}
        >
          {faq.map(group => (
            <option key={group.id} value={group.id}>
              {group.title}
            </option>
          ))}
        </select>
      </label>
      <div className="help-layout">
        <nav aria-label="Help Topics">
          {faq.map(group => (
            <button
              type="button"
              key={group.id}
              aria-pressed={selected.id === group.id}
              onClick={() => {
                const next = new URLSearchParams(params);
                next.set("topic", group.id);
                setParams(next);
              }}
            >
              {group.title}
            </button>
          ))}
        </nav>
        <div className="help-answers" id={selected.id}>
          {selected.items.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <div>{answer}</div>
            </details>
          ))}
          <aside className="help-contact">
            <h2>Still Need Help?</h2>
            <div>
              <p>Contact support at {contact}.</p>
              <p>
                For a purchase, open Product Support from{" "}
                <Link to="/workspace/library">Your Library</Link>.
              </p>
            </div>
          </aside>
        </div>
      </div>
      <nav className="help-policy-links" aria-label="Policies">
        <Link to="/terms" target="_blank" rel="noopener noreferrer">
          Terms
        </Link>
        <Link to="/privacy" target="_blank" rel="noopener noreferrer">
          Privacy Policy
        </Link>
        <Link to="/guidelines" target="_blank" rel="noopener noreferrer">
          Community Guidelines
        </Link>
        <a href={`mailto:${supportContactEmail}?subject=Accessibility%20Support`}>
          Accessibility Support
        </a>
        <a href={`mailto:${legalContactEmail}`}>Legal & Privacy Requests</a>
      </nav>
    </PageFrame>
  );
}
export function LiveInformation({ page }: { page: string }) {
  if (page === "commercial-access-agreement") return <PolicyPage kind="commercial-access" />;
  if (page === "terms" || page === "privacy" || page === "guidelines") return <PolicyPage kind={page} />;
  if (page === "help") return <HelpPage />;
  if (page === "how-it-works") return <HowItWorks />;
  const c = pages[page] || pages.about;
  return (
    <PageFrame className="prose-page">
      <PageHead title={c.title} body={c.intro} />
      <Contents sections={c.sections} />
      <SectionList sections={c.sections} />
      {page === "about" && (
        <div className="actions">
          <Link className="button" to="/projects">
            Explore Projects
          </Link>
          <Link className="text-link" to="/people">
            Find Collaborators
          </Link>
        </div>
      )}
    </PageFrame>
  );
}
