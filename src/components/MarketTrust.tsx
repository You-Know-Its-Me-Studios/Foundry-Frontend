import { useState } from "react";
import { CaretDown, CaretUp, Check, Copy, FileArchive, Terminal } from "@phosphor-icons/react";
import { useExpansion } from "../app/expansion";
import type { ResourceOptions } from "../app/resources";
import { usePerson, useTask } from "../app/state";
import { Link } from "./ApplicationNavigation";
import { marketFileSize } from "./MarketplaceUI";
import { ErrorBox } from "./ui";
import type { MarketProduct } from "../domain/marketplace";
import { profilePath } from "../domain/profile-path";
import { marketplaceServices } from "../services/marketplace";
import { trustApi, type PackagePreview as Preview } from "../services/trust";
import styles from "./MarketTrust.module.css";

const LIMIT = 12;
const productPath = (id: string) => `/marketplace/products/${encodeURIComponent(id)}`;
const projectPath = (id: string) => `/projects/${encodeURIComponent(id)}`;

// Detail pages call these with the id from the URL as they open, so each read runs alongside
// the page's own read; the section below shares the same request.
export const useBuiltWith = (projectId: string, options?: ResourceOptions) =>
  useExpansion(`built-with:${projectId}`, () => trustApi.projectProducts(projectId), options);
export const useProductProjects = (productId: string, options?: ResourceOptions) =>
  useExpansion(`product-projects:${productId}`, () => trustApi.productProjects(productId), options);
export const usePackagePreviews = (productId: string, options?: ResourceOptions) =>
  useExpansion(`package-preview:${productId}`, () => trustApi.packagePreviews(productId), options);
export const useCourseGraduates = (courseId: string, options?: ResourceOptions) =>
  useExpansion(`course-graduates:${courseId}`, () => trustApi.graduates(courseId), options);

/** Project page: the Marketplace products the project lists as Built With. */
export function BuiltWithSection({ projectId }: { projectId: string }) {
  const state = useBuiltWith(projectId);
  if (!state.data?.items.length) return null;
  return (
    <section className="detail-section" aria-labelledby="built-with-heading">
      <h2 id="built-with-heading">Built With</h2>
      <ul className={styles.list}>
        {state.data.items.map(product => (
          <li key={product.id}>
            <Link to={productPath(product.id)}>{product.title}</Link>
            <span className="small muted">{product.summary}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Project editor: choose up to twelve products from the owner's Marketplace purchases. */
export function BuiltWithEditor({
  value,
  onChange
}: {
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const library = useExpansion("built-with-library", () => marketplaceServices.library());
  // Only products Built With accepts: published Marketplace listings that are not sample data.
  const owned = [
    ...new Map(
      (library.data?.items || [])
        .filter(item => item.product.state === "published" && !item.product.demo)
        .map(item => [item.product.id, item.product])
    ).values()
  ];
  const unknown = value.filter(id => !owned.some(product => product.id === id));
  // Nothing to choose from: the editor shows no Built With section at all.
  if (!library.error && (!library.data || (!owned.length && !value.length))) return null;
  return (
    <fieldset className={styles.editor}>
      <legend className="field-label">Built With (Optional)</legend>
      <p className="small muted">
        List up to {LIMIT} Marketplace products you bought and use in this project. Each product
        page then links here while the project is published.
      </p>
      <ErrorBox error={library.error} />
      <div className={styles.choices}>
        {owned.map(product => (
          <label className="check-label" key={product.id}>
            <input
              type="checkbox"
              checked={value.includes(product.id)}
              disabled={!value.includes(product.id) && value.length >= LIMIT}
              onChange={event =>
                onChange(
                  event.target.checked
                    ? [...value, product.id]
                    : value.filter(id => id !== product.id)
                )
              }
            />
            {product.title}
          </label>
        ))}
        {unknown.map(id => (
          <label className="check-label" key={id}>
            <input
              type="checkbox"
              checked
              onChange={() => onChange(value.filter(item => item !== id))}
            />
            A listed product you sell or no longer hold
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Product page: published Foundry projects that list this product. */
export function UsedInProjects({ productId }: { productId: string }) {
  const state = useProductProjects(productId);
  if (!state.data?.total) return null;
  const { total, items } = state.data;
  return (
    <section className="commerce-product-section" aria-labelledby="used-in-heading">
      <h2 id="used-in-heading">
        Used in {total} Published Foundry {total === 1 ? "Project" : "Projects"}
      </h2>
      <ul className={styles.list}>
        {items.map(project => (
          <li key={project.id}>
            <Link to={projectPath(project.id)}>{project.name}</Link>
            <span className="small muted">{project.tagline}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PackageContents({ productId, preview }: { productId: string; preview: Preview }) {
  const [open, setOpen] = useState(false);
  const state = useExpansion(
    `package-contents:${productId}:${preview.fileId}`,
    () => trustApi.packageContents(productId, preview.fileId),
    { enabled: open }
  );
  const drawer = `package-drawer-${preview.fileId}`;
  return (
    <article className={styles.package}>
      <div className={styles.packageHeader}>
        <div className={styles.packageIdentity}>
          <span className={styles.packageIcon}>
            <FileArchive size={20} aria-hidden="true" />
          </span>
          <div className={styles.packageMeta}>
            <h4>{preview.name}</h4>
            <p>
              Version {preview.version} · {preview.platform} · {preview.fileCount.toLocaleString()}{" "}
              {preview.fileCount === 1 ? "file" : "files"} · {marketFileSize(preview.totalSize)}{" "}
              unpacked
            </p>
          </div>
        </div>
        <button
          type="button"
          className={`button subtle ${styles.packageToggle}`}
          aria-expanded={open}
          aria-controls={drawer}
          onClick={() => setOpen(value => !value)}
        >
          {open ? <CaretUp size={15} aria-hidden="true" /> : <CaretDown size={15} aria-hidden="true" />}
          {open ? "Hide Contents" : preview.readme ? "Inspect Files & README" : "Inspect Files"}
        </button>
      </div>
      <ul className={styles.types} aria-label="File Types">
        {preview.extensions.map(type => (
          <li key={type.extension || "none"}>
            <span className={styles.typeName}>{type.extension ? `.${type.extension}` : "No extension"}</span>
            <span className={styles.typeCount}>{type.files}</span>
          </li>
        ))}
        {preview.otherExtensions > 0 && (
          <li>
            <span className={styles.typeCount}>{preview.otherExtensions} more types</span>
          </li>
        )}
      </ul>
      {open && (
        <div className={styles.packageDrawer} id={drawer}>
          <ErrorBox error={state.error} />
          {state.loading && !state.data && (
            <p className="small muted" role="status">
              Loading package contents...
            </p>
          )}
          {state.data?.readme?.text && (
            <details open className={styles.manifestBlock}>
              <summary>{state.data.readme.path}</summary>
              <pre className={styles.readme}>{state.data.readme.text}</pre>
              {state.data.readme.truncated && (
                <p className={`small muted ${styles.manifestNote}`}>The README is longer than this preview.</p>
              )}
            </details>
          )}
          {state.data?.entries && (
            <details className={styles.manifestBlock}>
              <summary>
                All Files
                <span className={styles.summaryCount}>
                  {state.data.entries.length.toLocaleString()}{" "}
                  {state.data.entries.length === 1 ? "file" : "files"}
                </span>
              </summary>
              <ul className={styles.tree}>
                {state.data.entries.map(entry => (
                  <li key={entry.path}>
                    <span>{entry.path}</span>
                    <span>{marketFileSize(entry.size)}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </article>
  );
}

/** Product page: packages whose seller shows the file list and README before purchase. */
export function WhatsInside({ productId }: { productId: string }) {
  const state = usePackagePreviews(productId);
  if (!state.data?.packages.length) return null;
  return (
    <section className={styles.whatsInside} aria-labelledby="whats-inside-heading">
      <div className={styles.whatsInsideHeader}>
        <h3 id="whats-inside-heading">What&apos;s Inside</h3>
        <p>
          The seller shows each package&apos;s files and README before purchase. Files download
          after purchase.
        </p>
      </div>
      <div className={styles.packageList}>
        {state.data.packages.map(preview => (
          <PackageContents key={preview.fileId} productId={productId} preview={preview} />
        ))}
      </div>
    </section>
  );
}

/** Seller release manager: show or hide one ZIP package's contents before purchase. */
export function PackagePreviewToggle({
  fileId,
  enabled,
  onChanged,
  label = "Show Contents Before Purchase"
}: {
  fileId: string;
  enabled: boolean;
  onChanged: () => void;
  label?: string;
}) {
  const task = useTask();
  return (
    <>
      <label className="check-label">
        <input
          type="checkbox"
          checked={enabled}
          disabled={task.pending}
          onChange={event => {
            const next = event.target.checked;
            void task.run(
              async () => {
                await trustApi.setPackagePreview(fileId, next);
                onChanged();
              },
              next ? "Contents shown before purchase." : "Contents hidden before purchase."
            );
          }}
        />
        {label}
      </label>
      <ErrorBox error={task.error} />
    </>
  );
}

/** Course page: graduates who chose to be listed and are building in a published project. */
export function CourseGraduates({ courseId }: { courseId: string }) {
  const person = usePerson();
  const state = useCourseGraduates(courseId);
  const mine = useExpansion(`course-graduate:${courseId}`, () => trustApi.graduate(courseId), {
    enabled: !!person
  });
  const task = useTask();
  const listed = state.data?.items || [];
  if (!listed.length && !mine.data?.completed) return null;
  return (
    <section aria-labelledby="graduates-heading">
      <h2 id="graduates-heading">Graduates Building on Foundry</h2>
      {listed.length > 0 ? (
        <ul className={styles.list}>
          {listed.map(item => (
            <li key={item.person.id}>
              <Link to={profilePath(item.person)}>{item.person.name}</Link>
              <span className="small muted">
                Building{" "}
                {item.projects.map((project, index) => (
                  <span key={project.id}>
                    {index > 0 && ", "}
                    <Link to={projectPath(project.id)}>{project.name}</Link>
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="small muted">No graduates are listed yet.</p>
      )}
      {mine.data?.completed && (
        <label className="check-label">
          <input
            type="checkbox"
            checked={mine.data.showAsGraduate}
            disabled={task.pending}
            onChange={event => {
              const show = event.target.checked;
              void task.run(async () => {
                await trustApi.setGraduate(courseId, show);
                await Promise.all([mine.refresh(), state.refresh()]);
              });
            }}
          />
          List me here while I&apos;m building in a published project
        </label>
      )}
      <ErrorBox error={task.error} />
    </section>
  );
}

/** Where each declared agent reads add-ons from, for packages without their own setup file. */
const AGENT_SETUP: Record<string, string> = {
  "claude-code":
    "Claude Code: unzip into your project's .claude/ folder (or ~/.claude/ for every project). Skills go in .claude/skills/<name>/, commands in .claude/commands/ and subagents in .claude/agents/.",
  codex:
    "Codex: put AGENTS.md instructions in your project root, and skills or prompts in ~/.codex/ (skills in ~/.codex/skills/<name>/)."
};

/** Coding assistant tools: the package's own setup steps, or where the declared agents read them. */
export function QuickStart({ product, packages = true }: { product: MarketProduct; packages?: boolean }) {
  const state = usePackagePreviews(product.id, { enabled: packages });
  const [copied, setCopied] = useState<"copied" | "failed">();
  const found = state.data?.packages.find(item => item.quickStart)?.quickStart;
  const agents = (product.codingCompatibility?.agents || []).filter(agent => AGENT_SETUP[agent]);
  const text =
    found?.text ||
    [
      "Unzip the download after purchase.",
      ...agents.map(agent => AGENT_SETUP[agent]),
      ...(agents.length ? [] : ["Follow the README included in the package to install it in your coding agent."])
    ].join("\n\n");
  if (packages && state.loading && !state.data) return null;
  const copy = async () => {
    try {
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(text);
      setCopied("copied");
    } catch {
      setCopied("failed");
    }
  };
  return (
    <section className={styles.quickStart} aria-labelledby="quick-start-heading">
      <div className={styles.quickStartHeader}>
        <h3 id="quick-start-heading">
          <Terminal size={17} aria-hidden="true" /> Quick Start
        </h3>
        <button type="button" className="button subtle small" onClick={() => void copy()}>
          {copied === "copied" ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
          {copied === "copied" ? "Copied" : "Copy"}
        </button>
      </div>
      <p className="small muted">
        {found ? `From ${found.path} in this package.` : "This package has no setup file yet. Where your coding agent reads it:"}
      </p>
      <pre className={styles.readme}>
        <code>{text}</code>
      </pre>
      <p className="small muted" role="status">
        {copied === "failed" ? "Copying is unavailable in this browser. Select the text to copy it." : ""}
      </p>
    </section>
  );
}
