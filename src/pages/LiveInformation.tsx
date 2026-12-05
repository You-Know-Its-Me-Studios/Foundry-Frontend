import { useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import "./foundry-information.css";
import { PageHead } from "../components/ui";
import { DataState } from "../components/ExpansionUI";
import { useExpansion } from "../app/expansion";

import { policyClient } from "../services/policies";
import type { PolicySection } from "../domain/policies";
import {
  POLICY_TITLES,
  COMMERCIAL_ACCESS_TITLE,
  policyDate,
  type PolicyKind
} from "../domain/policies";
import { pages, type Section } from "../content/information-copy";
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
      {sections.map(s => (
        <section key={s.id} id={s.id}>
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
    <nav className="information-contents" aria-labelledby="information-contents-title">
      <p id="information-contents-title" className="information-contents-title">
        On This Page
      </p>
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
    <PageFrame className="prose-page information-page">
      <div className="information-layout">
        {p && <Contents sections={orderedPolicySections(kind, p.sections)} />}
        <div className="information-main">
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
                    Contact addresses below reflect Foundry's current email inboxes. Viewing this
                    updated contact information does not count as a new agreement acceptance, and
                    downloaded copies note any administrative updates.
                  </p>
                )}
                <div className="actions information-links">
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
                    Help Center
                  </Link>
                </div>
                <SectionList
                  sections={orderedPolicySections(kind, p.sections).map((s: PolicySection) => ({
                    ...s,
                    body: s.paragraphs.map((text, i) => (
                      <p key={i}>{policyContactLinks(text, p.operator.contact)}</p>
                    ))
                  }))}
                />
              </>
            )}
          </DataState>
        </div>
      </div>
    </PageFrame>
  );
}
export function LiveInformation({ page }: { page: string }) {
  if (page === "commercial-access-agreement") return <PolicyPage kind="commercial-access" />;
  if (page === "terms" || page === "privacy" || page === "guidelines") return <PolicyPage kind={page} />;
  const c = pages[page] || pages.about;
  return (
    <PageFrame className="prose-page information-page">
      <div className="information-layout">
        <Contents sections={c.sections} />
        <div className="information-main">
          <PageHead title={c.title} body={c.intro} />
          <SectionList sections={c.sections} />
        </div>
      </div>
      {page === "about" && (
        <div className="actions information-actions">
          <Link className="button" to="/projects">
            Explore Projects
          </Link>
          <Link className="button subtle" to="/people">
            Find Collaborators
          </Link>
        </div>
      )}
    </PageFrame>
  );
}
