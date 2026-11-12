import { Link } from "../components/ApplicationNavigation";
import {
  FileText,
  ArrowUpRight,
  ArrowRight,
  Sparkle,
  Stack,
  CaretDown
} from "@phosphor-icons/react";
import { PricingCard } from "../components/ui/bento-pricing";
import { PurchaseButton, dollars } from "../components/ExpansionUI";
import { expansionServices } from "../app/expansion";
import type { FileVersion } from "../domain/expansion";
import type { useTask } from "../app/state";
import { LearningInstruction } from "./LearningInstruction";
import "./foundry-learning.css";
import { ResourceLicense } from "../components/ResourceLicense";

type ResourceBodyRecord = {
  id: string;
  kind: string;
  contents: string[];
  files: FileVersion[];
  price: { amount: number };
  accessGranted?: boolean;
  summary?: string;
  prerequisites?: string;
  setupInstructions?: string;
  license?: string;
  objectives?: string[];
  constraints?: string;
  deliverables?: string;
  problem?: string;
  approach?: string;
  humanDecisions?: string;
  failures?: string;
  verification?: string;
  outcome?: string;
  sources?: string[];
  aiInvolvement?: string;
  plusIncluded?: boolean;
  reuseTerms?: string;
};

export function ResourceBody({
  r,
  task,
  fullAccess
}: {
  r: ResourceBodyRecord;
  task: ReturnType<typeof useTask>;
  fullAccess: boolean;
}) {
  const contents: string[] = r.contents;
  const section = (title: string, text?: string) =>
    text ? (
      <section className="resource-section" key={title}>
        <h2>{title}</h2>
        <LearningInstruction text={text} />
      </section>
    ) : null;
  const files = r.accessGranted && r.files.length > 0 && (
    <aside className="learning-resource-files">
      <h2>Related Files</h2>
      <p>Provided by the author for this resource.</p>
      <ul>
        {r.files.map(file => (
          <li key={file.id}>
            <FileText size={19} aria-hidden="true" />
            <div>
              <strong>{file.name || `Resource File · Version ${file.version}`}</strong>
              {file.notes && <LearningInstruction text={file.notes} />}
              <span>
                {file.mime ? file.mime.split("/").at(-1)?.toUpperCase() : `Version ${file.version}`}
                {typeof file.size === "number" && (
                  <>
                    {" "}
                    ·{" "}
                    {new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(
                      file.size /
                        (file.size >= 1_000_000 ? 1_000_000 : file.size >= 1_000 ? 1_000 : 1)
                    )}{" "}
                    {file.size >= 1_000_000 ? "MB" : file.size >= 1_000 ? "KB" : "B"}
                  </>
                )}
              </span>
            </div>
            <button
              type="button"
              className="button subtle"
              disabled={task.pending}
              onClick={() =>
                void task.run(async () => {
                  const result = await expansionServices.community.download(
                    "resources",
                    r.id,
                    file.id
                  );
                  window.open(result.url, "_blank", "noopener,noreferrer");
                })
              }
            >
              Download
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
  return (
    <div className="learning-resource-reader">
      {!!contents?.length && (
        <aside className="learning-resource-contents" aria-label="What’s Included">
          <h2>What’s Included</h2>
          <ol>
            {contents.map((title, index) => (
              <li key={index}>
                <span>{title}</span>
              </li>
            ))}
          </ol>
        </aside>
      )}
      <div className="learning-resource-content">
        {section("About This Resource", r.summary)}
        {section("Before You Start", r.prerequisites)}
        {section("Setup Instructions", r.setupInstructions)}
        {r.license && (
          <section className="resource-section">
            <h2>License</h2>
            <ResourceLicense id={r.license} />
          </section>
        )}
        {r.accessGranted ? (
          <>
            {r.kind === "example" && !!r.objectives?.length && (
              <>
                <section className="resource-section">
                  <h2>Objectives</h2>
                  <ul>
                    {r.objectives?.map((item, index) => (
                      <li key={index}>{item}</li>
                    ))}
                  </ul>
                </section>
                {section("Constraints", r.constraints)}
                {section("Deliverables", r.deliverables)}
              </>
            )}
            {r.kind === "example" && !!r.objectives?.length && (
              <Link
                className="button"
                to={`/workspace/editor/submissions/new?resourceId=${encodeURIComponent(r.id)}&returnTo=${encodeURIComponent(`/learning/${r.id}`)}`}
              >
                Submit Practice Work
                <ArrowRight size={17} />
              </Link>
            )}
            {r.kind === "example" &&
              (
                [
                  ["problem", "Problem"],
                  ["approach", "Approach"],
                  ["humanDecisions", "Human Decisions"],
                  ["failures", "Failures and Changes"],
                  ["verification", "Verification"],
                  ["outcome", "Outcome"]
                ] as const
              ).map(([key, title]) => section(title, r[key]))}
            {!!r.sources?.filter(Boolean).length && (
              <section className="resource-section">
                <h2>Sources</h2>
                <ul>
                  {r.sources.filter(Boolean).map((url: string) => (
                    <li key={url}>
                      <a href={url} target="_blank" rel="noopener noreferrer">
                        {new URL(url).hostname}
                        <ArrowUpRight size={14} />
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {files}
            {r.aiInvolvement && (
              <details className="learning-resource-disclosure">
                <summary>
                  <Sparkle size={18} aria-hidden="true" />
                  AI Involvement
                  <CaretDown size={16} aria-hidden="true" />
                </summary>
                <LearningInstruction text={r.aiInvolvement} />
              </details>
            )}
            {r.reuseTerms && (
              <details className="learning-resource-disclosure">
                <summary>
                  <Stack size={18} aria-hidden="true" />
                  Reuse Terms
                  <CaretDown size={16} aria-hidden="true" />
                </summary>
                <LearningInstruction text={r.reuseTerms} />
              </details>
            )}
          </>
        ) : (
          <PricingCard
            className="locked-resource"
            titleBadge={
              fullAccess
                ? r.price.amount > 0
                  ? "Purchase Access"
                  : "Access Unavailable"
                : r.plusIncluded
                  ? "Included With Plus"
                  : "Purchase Access"
            }
            priceLabel={r.price.amount > 0 ? dollars(r.price.amount) : undefined}
          >
            {r.price.amount > 0 && (
              <PurchaseButton kind="resource" targetId={r.id} title="Review Resource Purchase" />
            )}
            {r.plusIncluded && !fullAccess && (
              <Link className="text-link" to="/pricing">
                Compare Plus
                <ArrowRight size={16} />
              </Link>
            )}
          </PricingCard>
        )}
      </div>
    </div>
  );
}
