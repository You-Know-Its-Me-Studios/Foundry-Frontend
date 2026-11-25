import { useExpansion } from "../app/expansion";
import { request } from "../services/api";
import { receiptsApi } from "../services/receipts";
import { challengeSolutionsApi } from "../services/challengeSolutions";
import { DateLabel } from "../components/ui";
import styles from "./Reliability.module.css";

type OwnerRecord = {
  decisions: {
    counted: number;
    decided: number;
    enough: boolean;
    rate: number | null;
    windowDays: number;
    dueDays: number;
  };
  updates: {
    lastAt: string | null;
    recentCount: number;
    everyDays: number | null;
    windowDays: number;
  };
};

/** What Foundry recorded about how an owner answers bids and keeps their projects updated. */
export function OwnerReliability({ ownerId }: { ownerId: string }) {
  const state = useExpansion(`owner-reliability:${ownerId}`, () =>
    request<OwnerRecord>(`/public/owners/${encodeURIComponent(ownerId)}/reliability`)
  );
  const value = state.data;
  if (!value || (!value.decisions.counted && !value.updates.lastAt)) return null;
  const { decisions, updates } = value;
  return (
    <dl className={styles.record} aria-label="Owner Record">
      {decisions.counted > 0 && (
        <>
          <dt>Application Decisions</dt>
          <dd>
            {decisions.enough
              ? `A clear decision on ${decisions.decided} of ${decisions.counted} applications`
              : "Not enough applications yet to show a decision record"}
            <small>
              Applications from the last {decisions.windowDays} days. An application still without a
              decision after {decisions.dueDays} days counts as undecided.
            </small>
          </dd>
        </>
      )}
      {updates.lastAt && (
        <>
          <dt>Project Updates</dt>
          <dd>
            {updates.everyDays
              ? `About every ${updates.everyDays} ${updates.everyDays === 1 ? "day" : "days"} · `
              : ""}
            Last update <DateLabel value={updates.lastAt} />
          </dd>
        </>
      )}
    </dl>
  );
}

/** Work Foundry itself recorded for a contributor: accepted contributions, Challenge solutions and completed courses. */
export function ContributorTrackRecord({
  profileId,
  showEmpty = false
}: {
  profileId: string;
  showEmpty?: boolean;
}) {
  const receipts = useExpansion(`confirmed-contributions:${profileId}`, () =>
    receiptsApi.confirmed(profileId)
  );
  const courses = useExpansion(`course-completions:${profileId}`, () =>
    request<{ items: unknown[] }>(`/courses/completions/${encodeURIComponent(profileId)}`)
  );
  const solutions = useExpansion(`showcased-solutions:${profileId}`, () =>
    challengeSolutionsApi.forProfile(profileId)
  );
  if (!receipts.data || !courses.data || (!solutions.data && !solutions.error)) return null;
  const facts = [
    [
      receipts.data.receipts.length,
      "Project-Confirmed Contribution",
      "Project-Confirmed Contributions"
    ],
    [solutions.data?.items.length || 0, "Challenge Solution", "Challenge Solutions"],
    [courses.data.items.length, "Foundry Course Completed", "Foundry Courses Completed"]
  ] as const;
  const recorded = facts.filter(([count]) => count > 0);
  if (!recorded.length && !showEmpty) return null;
  return (
    <p className={styles.track} aria-label="Track Record on Foundry">
      <strong>Track Record on Foundry:</strong>{" "}
      {recorded.length
        ? recorded.map(([count, one, many]) => `${count} ${count === 1 ? one : many}`).join(" · ")
        : "No accepted contributions, Challenge solutions or completed courses recorded yet."}
    </p>
  );
}
