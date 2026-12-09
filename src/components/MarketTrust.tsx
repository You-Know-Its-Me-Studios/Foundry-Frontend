import { useState, type ReactNode } from "react";
import {
  BookOpen,
  CaretDown,
  CaretUp,
  Check,
  Copy,
  FileArchive,
  Package,
  ShieldCheck,
  Terminal
} from "@/components/icons";
import { useExpansion } from "../app/expansion";
import type { ResourceOptions } from "../app/resources";
import { usePerson, useTask } from "../app/state";
import { useCourseFileSource } from "../courses/CourseMedia";
import { Link } from "./ApplicationNavigation";
import { InlineLoader } from "./loading/Loaders";
import { marketFileSize, money } from "./MarketplaceUI";
import { ResponsiveMedia } from "./ResponsiveMedia";
import { DateLabel, ErrorBox } from "./ui";
import type { MarketProduct } from "../domain/marketplace";
import { ServiceError } from "../domain/models";
import { profilePath } from "../domain/profile-path";
import { useProductImpression } from "../app/impressions";
import { courseServices } from "../services/courses";
import { marketplaceServices } from "../services/marketplace";
import {
  trustApi,
  type PackagePreview as Preview,
  type RelatedCourse,
  type RelatedProduct
} from "../services/trust";
import styles from "./MarketTrust.module.css";
import { PackageXRayBadge, ProoflineBadge } from "./BrandMarks";

const LIMIT = 12;
const productPath = (id: string) => `/marketplace/products/${encodeURIComponent(id)}`;
const projectPath = (id: string) => `/projects/${encodeURIComponent(id)}`;

// Detail pages call these with the id from the URL as they open, so each read runs alongside
// the page's own read; the section below shares the same request.
export const useBuiltWith = (projectId: string, options?: ResourceOptions) =>
  useExpansion(`built-with:${projectId}`, () => trustApi.projectProducts(projectId), options);
/** Product page: the related courses and the projects using the product, in one read. */
export const useProductRelated = (productId: string, options?: ResourceOptions) =>
  useExpansion(`product-related:${productId}`, () => trustApi.productRelated(productId), options);
export const usePackagePreviews = (productId: string, options?: ResourceOptions) =>
  useExpansion(`package-preview:${productId}`, () => trustApi.packagePreviews(productId), options);
/** Course page: the companion products and the graduates building on Foundry, in one read. */
export const useCourseRelated = (courseId: string, options?: ResourceOptions) =>
  useExpansion(`course-related:${courseId}`, () => trustApi.courseRelated(courseId), options);
export const useProfileProof = (profileId: string, options?: ResourceOptions) =>
  useExpansion(`profile-proof:${profileId}`, () => trustApi.profileProof(profileId), options);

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
            A product you sell or no longer own
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Product page: published Foundry projects that list this product. */
export function UsedInProjects({ productId }: { productId: string }) {
  const state = useProductRelated(productId);
  if (!state.data?.projects.total) return null;
  const { total, items } = state.data.projects;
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
              Loading package contents…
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
        <h3 id="whats-inside-heading" className={styles.whatsInsideTitle}>
          <PackageXRayBadge size="icon" iconSize={22} label="" /> Package X-Ray: Files &amp; README
        </h3>
        <p>Preview each package&apos;s file list and README before downloading.</p>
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
  label = "Show files & README in Package X-Ray before download"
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
  const state = useCourseRelated(courseId);
  const mine = useExpansion(`course-graduate:${courseId}`, () => trustApi.graduate(courseId), {
    enabled: !!person
  });
  const task = useTask();
  const listed = state.data?.graduates.items || [];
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

const LINK_LIMIT = 5;
const counted = (count: number, one: string, many: string) =>
  `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
const productPriceLabel = ({ mode, amount }: RelatedProduct["pricing"]) =>
  mode === "free"
    ? "Free"
    : mode === "pay-what-you-want"
      ? amount
        ? `${money(amount)} Minimum`
        : "Pay What You Want"
      : money(amount);

function CrossLinkCard({
  href,
  title,
  summary,
  meta,
  cover,
  productId
}: {
  href: string;
  title: string;
  summary: string;
  meta: string;
  cover: ReactNode;
  /** A product's card is a discovery impression once seen. */
  productId?: string;
}) {
  const seen = useProductImpression(productId);
  return (
    <li>
      <Link ref={seen} className={styles.crossLink} to={href}>
        <span className={styles.crossLinkCover} aria-hidden="true">
          {cover}
        </span>
        <span className={styles.crossLinkText}>
          <strong>{title}</strong>
          {summary && <span className={styles.crossLinkSummary}>{summary}</span>}
          <span className={styles.crossLinkMeta}>{meta}</span>
        </span>
      </Link>
    </li>
  );
}
function CourseCover({ course }: { course: RelatedCourse }) {
  const source = useCourseFileSource();
  const fallback = <BookOpen size={22} />;
  return course.thumbnailId ? (
    <ResponsiveMedia
      src={source(course.id, course.thumbnailId)}
      alt=""
      imageWidth={160}
      retryable={false}
      fallback={fallback}
    />
  ) : (
    fallback
  );
}
function ProductCover({ product }: { product: RelatedProduct }) {
  const fallback = <Package size={22} />;
  return product.cover ? (
    <ResponsiveMedia
      mediaId={product.cover.mediaId}
      media={product.cover.media}
      src={product.cover.url}
      alt=""
      imageWidth={160}
      retryable={false}
      fallback={fallback}
    />
  ) : (
    fallback
  );
}

/** Product page: published Foundry courses the seller links to. Absent when there are none. */
export function RelatedCourses({ productId }: { productId: string }) {
  const courses = useProductRelated(productId).data?.courses || [];
  if (!courses.length) return null;
  return (
    <section className="commerce-product-section" aria-labelledby="related-courses-heading">
      <h2 id="related-courses-heading">Learn How It Works</h2>
      <ul className={styles.crossLinks}>
        {courses.map(course => (
          <CrossLinkCard
            key={course.id}
            href={course.href}
            title={course.title}
            summary={course.summary}
            meta={`Course · ${course.pricing.mode === "paid" ? money(course.pricing.amount) : "Free"}`}
            cover={<CourseCover course={course} />}
          />
        ))}
      </ul>
    </section>
  );
}

/** Course page and the course's last lesson: listed products the author links to. Absent when
 * there are none. */
export function CompanionProducts({ courseId }: { courseId: string }) {
  const products = useCourseRelated(courseId).data?.products || [];
  if (!products.length) return null;
  return (
    <section className={styles.companions} aria-labelledby="companion-products-heading">
      <h2 id="companion-products-heading">Tools Used &amp; Companion Products</h2>
      <ul className={styles.crossLinks}>
        {products.map(product => (
          <CrossLinkCard
            key={product.id}
            href={product.href}
            title={product.title}
            summary={product.summary}
            meta={`Marketplace Product · ${productPriceLabel(product.pricing)}`}
            cover={<ProductCover product={product} />}
            productId={product.id}
          />
        ))}
      </ul>
    </section>
  );
}

/** Free Didit identity-verified badge shown across profiles, storefronts, products, and Glint. */
export function VerifiedCreatorBadge({
  verified,
  prooflineEarned = false
}: {
  verified?: boolean;
  prooflineEarned?: boolean;
}) {
  if (!verified && !prooflineEarned) return null;
  return (
    <>
      {verified && (
        <span
          className="badge"
          title="Identity verified for free through Didit"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            color: "var(--success, #16a34a)",
            borderColor: "color-mix(in srgb, var(--success, #16a34a) 40%, var(--line))"
          }}
        >
          <ShieldCheck size={14} weight="fill" aria-hidden="true" />
          ID Verified
        </span>
      )}
      {prooflineEarned && <ProoflineBadge size="small" iconSize={18} />}
    </>
  );
}

/** Profile header: the Proofline strip, milestones Foundry counted from its own records. Only
 * milestones a member has reached are listed, so a new profile shows nothing rather than zeros.
 * An earned Proofline adds the green approval mark. */
export function ProofStrip({ profileId }: { profileId: string }) {
  const proof = useProfileProof(profileId).data;
  if (!proof) return null;
  const facts = [
    proof.identityVerified ? "ID-Verified" : "",
    proof.publishedProducts
      ? counted(proof.publishedProducts, "Shipped Product", "Shipped Products")
      : "",
    proof.totalProductDownloads
      ? counted(proof.totalProductDownloads, "Product Acquisition", "Product Acquisitions")
      : "",
    proof.publishedCourses
      ? counted(proof.publishedCourses, "Published Course", "Published Courses")
      : "",
    proof.courseEnrollments
      ? counted(proof.courseEnrollments, "Learner Enrolled", "Learners Enrolled")
      : "",
    proof.completedTeamRoles
      ? counted(proof.completedTeamRoles, "Project Team Role", "Project Team Roles")
      : "",
    proof.activeAlloyDaysLast30 ? "Active in Alloy" : ""
  ].filter(Boolean);
  if (!facts.length) return null;
  return (
    <section className={styles.proof} aria-labelledby="proof-heading">
      <h2 id="proof-heading" className={styles.proofTitle}>
        {proof.proofline?.earned ? (
          <ProoflineBadge size="hero" iconSize={20} />
        ) : (
          "Proofline"
        )}
      </h2>
      <ul className={styles.proofFacts}>
        {facts.map(fact => (
          <li key={fact}>{fact}</li>
        ))}
      </ul>
      <Link className="small text-link" to="/help/foundry/security-and-trust#proofline">
        About Proofline
      </Link>
    </section>
  );
}

/** Profile page: the member's most recent live products and courses. */
export function ShippedOnFoundry({ profileId }: { profileId: string }) {
  const items = useProfileProof(profileId).data?.recentShipped || [];
  if (!items.length) return null;
  return (
    <section className="detail-section" aria-labelledby="shipped-on-foundry-heading">
      <h2 id="shipped-on-foundry-heading">Shipped on Foundry</h2>
      <ul className={styles.list}>
        {items.map(item => (
          <li key={`${item.kind}:${item.id}`}>
            <Link to={item.href}>{item.title}</Link>
            <span className="small muted">
              {item.kind === "product" ? "Marketplace Product" : "Course"} ·{" "}
              <DateLabel value={item.publishedAt} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

type LinkChoice = { id: string; title?: string };
/** The title of a linked item, or none when it is no longer available. */
async function linkedTitle(id: string, read: () => Promise<string>): Promise<LinkChoice> {
  try {
    return { id, title: await read() };
  } catch (error) {
    if (error instanceof ServiceError && error.code === "NOT_FOUND") return { id };
    throw error;
  }
}
function LinkChoices({
  choices,
  value,
  onChange,
  unavailable
}: {
  choices: LinkChoice[];
  value: string[];
  onChange: (ids: string[]) => void;
  unavailable: string;
}) {
  if (!choices.length) return null;
  return (
    <div className={styles.choices}>
      {choices.map(choice => (
        <label className="check-label" key={choice.id}>
          <input
            type="checkbox"
            checked={value.includes(choice.id)}
            disabled={!value.includes(choice.id) && value.length >= LINK_LIMIT}
            onChange={event =>
              onChange(
                event.target.checked
                  ? [...value, choice.id]
                  : value.filter(id => id !== choice.id)
              )
            }
          />
          {choice.title ?? unavailable}
        </label>
      ))}
    </div>
  );
}
/** Editor picker for cross-links: links already chosen, then the creator's own items. Creators
 * link only their own items (the server enforces it). Up to five. */
function CrossLinkPicker({
  resource,
  legend,
  hint,
  noun,
  value,
  onChange,
  own,
  resolve
}: {
  resource: string;
  legend: string;
  hint: string;
  noun: string;
  value: string[];
  onChange: (ids: string[]) => void;
  own: { data?: LinkChoice[]; loading: boolean; error?: Error };
  resolve: (id: string) => Promise<LinkChoice>;
}) {
  const known = own.data || [];
  const unknown = value.filter(id => !known.some(choice => choice.id === id));
  const named = useExpansion(
    `${resource}:chosen:${unknown.join(",")}`,
    () => Promise.all(unknown.map(resolve)),
    { enabled: unknown.length > 0 }
  );
  const titled = [...known, ...(named.data || [])];
  const primary = [
    ...value.map(id => titled.find(choice => choice.id === id && choice.title) || { id }),
    ...known.filter(choice => !value.includes(choice.id))
  ];
  return (
    <fieldset className={styles.editor}>
      <legend className="field-label">{legend}</legend>
      <p className="small muted">{hint}</p>
      <ErrorBox error={own.error || named.error} />
      {own.loading && !own.data && <InlineLoader label={`Loading Your ${noun}s…`} />}
      <LinkChoices
        choices={primary}
        value={value}
        onChange={onChange}
        unavailable={
          named.loading ? "Loading…" : `A ${noun.toLowerCase()} that is no longer available`
        }
      />
      {own.data && !primary.length && (
        <p className="small muted">You have no published {noun.toLowerCase()}s to link yet.</p>
      )}
    </fieldset>
  );
}

/** Product editor: published Foundry courses the product page links to. */
export function RelatedCoursesEditor({
  value,
  onChange
}: {
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const own = useExpansion("related-course-choices", () =>
    courseServices
      .list(1, true)
      .then(page =>
        page.items
          .filter(course => course.state === "published" && !course.demo)
          .map(course => ({ id: course.id, title: course.title }))
      )
  );
  return (
    <CrossLinkPicker
      resource="related-courses"
      legend="Related Courses (Optional)"
      hint={`Link up to ${LINK_LIMIT} of your published Foundry courses that teach this product or how to use it. Your product page links to each one.`}
      noun="Course"
      value={value}
      onChange={onChange}
      own={own}
      resolve={id =>
        linkedTitle(id, () => courseServices.overview(id).then(read => read.course.title))
      }
    />
  );
}

/** Course editor: listed Marketplace products the course page links to. */
export function CompanionProductsEditor({
  value,
  onChange
}: {
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const own = useExpansion("companion-product-choices", async () => {
    const account = await marketplaceServices.account();
    const pages = await Promise.all(
      account.stores
        .filter(store => store.permission === "owner")
        .map(store => marketplaceServices.search({ storefrontId: store.id, pageSize: 24 }))
    );
    return pages
      .flatMap(page => page.items)
      .filter(product => !product.demo)
      .map(product => ({ id: product.id, title: product.title }));
  });
  return (
    <CrossLinkPicker
      resource="companion-products"
      legend="Companion Products (Optional)"
      hint={`Link up to ${LINK_LIMIT} of your Marketplace products this course uses or pairs with. Your course page and its last lesson link to each one.`}
      noun="Product"
      value={value}
      onChange={onChange}
      own={own}
      resolve={id =>
        linkedTitle(id, () => marketplaceServices.product(id).then(read => read.product.title))
      }
    />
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
      product.pricing === "free" ? "Download and unzip the package." : "Unzip the downloaded package.",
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
        {found
          ? `From ${found.path} in this package.`
          : state.data?.packages.length
            ? "Default install paths for compatible coding agents:"
            : "Default install paths for compatible coding agents (see the included README after downloading):"}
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
