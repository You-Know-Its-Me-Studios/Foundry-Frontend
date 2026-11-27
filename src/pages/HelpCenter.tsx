import { useRef, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { PageLoader, SectionLoader } from "../components/loading/Loaders";
import { MarkdownBody } from "../components/MarkdownBody";
import { HelpLayout } from "../components/help/HelpLayout";
import { HelpSearchPanel, useHelpSearchShortcut } from "../components/help/HelpSearch";
import { ArrowLeft, ArrowRight, ArrowUpRight, ChatsCircle, Code, EnvelopeSimple, GameController, ShieldCheck, SquaresFour, WarningCircle } from "@/components/icons";
import { useExpansion } from "../app/expansion";
import { HELP_TITLE, STATUS_URL, helpArticlePath, helpSectionHeading, helpSectionPath, sectionArticles, type HelpIndex } from "../domain/help";
import { helpService } from "../services/help";
import { faq } from "../content/information-copy";
import { legalContactEmail, supportContactEmail } from "../content/legal-contact";
import "../help.css";

const SECTION_ICONS: Record<string, ReactNode> = {
  foundry: <SquaresFour size={22} aria-hidden="true" />,
  alloy: <ChatsCircle size={22} aria-hidden="true" />,
  play: <GameController size={22} aria-hidden="true" />,
  developers: <Code size={22} aria-hidden="true" />
};

function useHelpIndex() {
  return useExpansion("help-index", () => helpService.index());
}

function HelpUnavailable({ what }: { what: string }) {
  return (
    <div className="help-unavailable" role="status">
      <WarningCircle size={28} aria-hidden="true" />
      <h1>{what} isn&apos;t available</h1>
      <p>It may have moved, or the address may be mistyped.</p>
      <Link className="button" to="/help">
        Go to the Help Center
      </Link>
    </div>
  );
}

function Breadcrumbs({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav className="help-breadcrumbs" aria-label="Breadcrumb">
      <ol>
        {items.map((item, position) => (
          <li key={item.label}>
            {item.to && position < items.length - 1 ? <Link to={item.to}>{item.label}</Link> : <span aria-current="page">{item.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** /help: search, the four product areas, common questions, status, security and support. */
export function HelpHome() {
  const index = useHelpIndex();
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useHelpSearchShortcut(root, () => input.current?.focus());
  if (!index.data)
    return index.error ? (
      <PageFrame className="help-home-page">
        <HelpUnavailable what="The Help Center" />
      </PageFrame>
    ) : (
      <PageLoader label="Loading the Help Center" />
    );
  const value: HelpIndex = index.data;
  return (
    <PageFrame className="help-home-page">
      <div ref={root} className="help-home">
        <header className="help-hero">
          <h1>{HELP_TITLE}</h1>
          <p className="lede">Guides for Foundry, Alloy and Foundry Play, and docs for developers building with Foundry MCP and the Play SDK.</p>
          <HelpSearchPanel index={value} inputRef={input} shortcutHint="/" />
        </header>

        <section className="help-home-section" aria-labelledby="help-products">
          <h2 id="help-products">Browse by Product</h2>
          <ul className="help-cards">
            {value.sections.map(section => {
              const articles = sectionArticles(value, section.id);
              return (
                <li key={section.id} className="help-card">
                  <div className="help-card-head">
                    {SECTION_ICONS[section.id]}
                    <h3>
                      <Link to={helpSectionPath(section.id)}>{section.title}</Link>
                    </h3>
                  </div>
                  <p>{section.description}</p>
                  <ul className="help-card-links">
                    {articles.slice(0, 4).map(article => (
                      <li key={article.slug}>
                        <Link to={helpArticlePath(article.section, article.slug)}>{article.title}</Link>
                      </li>
                    ))}
                  </ul>
                  <Link className="text-link help-card-all" to={helpSectionPath(section.id)}>
                    All {articles.length} {section.title} articles
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="help-home-section" aria-labelledby="help-faq">
          <h2 id="help-faq">Common Questions</h2>
          <div className="help-faq-groups">
            {faq.map(group => (
              <div key={group.id} id={group.id} className="help-faq">
                <h3>{group.title}</h3>
                {group.items.map(([question, answer]) => (
                  <details key={question}>
                    <summary>{question}</summary>
                    <div>{answer}</div>
                  </details>
                ))}
              </div>
            ))}
          </div>
        </section>

        <section className="help-home-section" aria-labelledby="help-support">
          <h2 id="help-support">Status, Security and Support</h2>
          <div className="help-support-grid">
            <article className="help-support-card">
              <h3>System Status</h3>
              <p>See whether Foundry, Alloy and Foundry Play are running normally, and follow any incident.</p>
              <a className="text-link" href={STATUS_URL} target="_blank" rel="noopener noreferrer">
                Open the status page <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            </article>
            <article className="help-support-card">
              <h3>
                <ShieldCheck size={20} aria-hidden="true" /> Security &amp; Trust
              </h3>
              <p>How Package X-Ray inspects files, how Proofline is earned, and how payments, accounts and identity data are protected.</p>
              <Link className="text-link" to="/help/foundry/security-and-trust">
                Read Security &amp; Trust
              </Link>
            </article>
            <article className="help-support-card" id="contact">
              <h3>
                <EnvelopeSimple size={20} aria-hidden="true" /> Contact Support
              </h3>
              <p>
                Email <a href={`mailto:${supportContactEmail}`}>{supportContactEmail}</a>. To get an answer faster, include:
              </p>
              <ul>
                <li>The email address on your Foundry account.</li>
                <li>The address of the page where it happened.</li>
                <li>What you did, what you expected, and what happened instead.</li>
                <li>Any error message or code shown, like FP003.</li>
                <li>A screenshot, if it helps.</li>
              </ul>
              <p>Never send your password, recovery codes or full card number. For a purchase, open Product Support from <Link to="/workspace/library">Your Library</Link>.</p>
            </article>
          </div>
        </section>

        <nav className="help-policy-links" aria-label="Policies">
          <Link to="/terms">Terms</Link>
          <Link to="/privacy">Privacy Policy</Link>
          <Link to="/guidelines">Community Guidelines</Link>
          <a href={`mailto:${supportContactEmail}?subject=Accessibility%20Support`}>Accessibility Support</a>
          <a href={`mailto:${legalContactEmail}`}>Legal &amp; Privacy Requests</a>
        </nav>
      </div>
    </PageFrame>
  );
}

/** /help/<section>: every group and article in the section. */
export function HelpSectionPage() {
  const { section: sectionId = "" } = useParams();
  const index = useHelpIndex();
  const section = index.data?.sections.find(entry => entry.id === sectionId);
  if (!index.data)
    return index.error ? (
      <PageFrame className="help-home-page">
        <HelpUnavailable what="This section" />
      </PageFrame>
    ) : (
      <PageLoader label="Loading the Help Center" />
    );
  const value = index.data;
  const articles = new Map(value.articles.filter(article => article.section === sectionId).map(article => [article.slug, article]));
  return (
    <HelpLayout index={value} sectionId={sectionId}>
      {!section ? (
        <HelpUnavailable what="This section" />
      ) : (
        <article className="help-section">
          <Breadcrumbs items={[{ label: "Help Center", to: "/help" }, { label: section.title }]} />
          <h1>{helpSectionHeading(section)}</h1>
          <p className="lede">{section.description}</p>
          {section.groups.map(group => (
            <section key={group.title} className="help-section-group">
              <h2>{group.title}</h2>
              <ul className="help-article-list">
                {group.articles.map(slug => {
                  const article = articles.get(slug);
                  return article ? (
                    <li key={slug}>
                      <Link to={helpArticlePath(sectionId, slug)}>{article.title}</Link>
                      <p>{article.description}</p>
                    </li>
                  ) : null;
                })}
              </ul>
            </section>
          ))}
        </article>
      )}
    </HelpLayout>
  );
}

/** /help/<section>/<slug>: one article, with breadcrumbs and the previous and next articles. */
export function HelpArticlePage() {
  const { section: sectionId = "", slug = "" } = useParams();
  const index = useHelpIndex();
  const article = useExpansion(`help-article:${sectionId}/${slug}`, () => helpService.article(sectionId, slug));
  // The layout stays on screen while the next article loads; only a missing index blocks the page.
  if (!index.data)
    return index.error ? (
      <PageFrame className="help-home-page">
        <HelpUnavailable what="This article" />
      </PageFrame>
    ) : (
      <PageLoader label="Loading the article" />
    );
  const value = index.data;
  const section = value.sections.find(entry => entry.id === sectionId);
  const ordered = sectionArticles(value, sectionId);
  const position = ordered.findIndex(entry => entry.slug === slug);
  const previous = position > 0 ? ordered[position - 1] : undefined;
  const next = position >= 0 && position < ordered.length - 1 ? ordered[position + 1] : undefined;
  const data = article.data;
  return (
    <HelpLayout index={value} sectionId={sectionId} headings={data?.headings}>
      {!data && !article.error ? (
        <SectionLoader label="Loading the article" />
      ) : !data || !section ? (
        <HelpUnavailable what="This article" />
      ) : (
        <article className="help-article">
          <Breadcrumbs items={[{ label: "Help Center", to: "/help" }, { label: section.title, to: helpSectionPath(section.id) }, { label: data.title }]} />
          <h1>{data.title}</h1>
          <p className="help-article-description">{data.description}</p>
          <p className="help-article-meta">
            {data.group} · {data.readingMinutes} min read
          </p>
          <MarkdownBody html={data.html} className="help-body" />
          <nav className="help-pager" aria-label="More in this section">
            {previous ? (
              <Link className="help-pager-link" rel="prev" to={helpArticlePath(previous.section, previous.slug)}>
                <span>
                  <ArrowLeft size={14} aria-hidden="true" /> Previous
                </span>
                <strong>{previous.title}</strong>
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link className="help-pager-link help-pager-next" rel="next" to={helpArticlePath(next.section, next.slug)}>
                <span>
                  Next <ArrowRight size={14} aria-hidden="true" />
                </span>
                <strong>{next.title}</strong>
              </Link>
            )}
          </nav>
          <p className="help-article-support">
            Still stuck? <Link to="/help#contact">Contact Support</Link>.
          </p>
        </article>
      )}
    </HelpLayout>
  );
}
