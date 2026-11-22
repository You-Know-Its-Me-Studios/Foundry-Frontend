import { useId, useState } from "react";
import { useApp, usePerson, useTask } from "../app/state";
import { request } from "../services/api";
import { ErrorBox, Field } from "./ui";
import type { TeamLibraryView, TeamTier } from "../domain/marketplace";
import styles from "./TeamLicense.module.css";

type SeatsView = {
  entitlementId: string;
  projectName: string;
  seats: number;
  people: {
    profileId: string;
    membershipId?: string;
    name: string;
    owner: boolean;
    seat: boolean;
    chosen: boolean;
  }[];
};
const dollars = (cents: number) =>
  (cents / 100).toLocaleString(undefined, { style: "currency", currency: "USD" });
const seatsPath = (id: string) => `/marketplace/team-licenses/${encodeURIComponent(id)}/seats`;

/** Seller editor: the optional Project Team License tier on a fixed-price license option. */
export function TeamTierEditor({
  price,
  value,
  onChange
}: {
  price: number;
  value?: TeamTier;
  onChange: (team: TeamTier | undefined) => void;
}) {
  return (
    <div className={styles.tier}>
      <label className="check-label">
        <input
          type="checkbox"
          checked={!!value}
          onChange={event =>
            onChange(
              event.target.checked ? { price: Math.round(price * 2.5), seats: 5 } : undefined
            )
          }
        />
        Offer a Project Team License
      </label>
      {value && (
        <div className="form-grid">
          <Field label="Team Price (USD)" hint="Above the single price.">
            <input
              type="number"
              min={0}
              step="0.01"
              value={value.price / 100}
              onChange={event =>
                onChange({ ...value, price: Math.round(Number(event.target.value) * 100) })
              }
            />
          </Field>
          <Field label="Seats" hint="2 to 100 people on one Foundry project.">
            <input
              type="number"
              min={2}
              max={100}
              step={1}
              value={value.seats}
              onChange={event => onChange({ ...value, seats: Number(event.target.value) })}
            />
          </Field>
        </div>
      )}
      {value && (
        <p className="small muted">
          The buyer chooses one Foundry project they own. Its owner and current members, up to the
          seats, can download the product. Access follows the team as people join and leave.
        </p>
      )}
    </div>
  );
}

/** Product page: buy for yourself, or a Project Team License for a project you own. */
export function TeamPurchaseChoice({
  tier,
  singlePrice,
  projectId,
  onChange
}: {
  tier: TeamTier;
  singlePrice: number;
  projectId: string | null;
  onChange: (projectId: string | null) => void;
}) {
  const person = usePerson(),
    { data } = useApp();
  const name = useId();
  const owned = person ? data.projects.filter(project => project.ownerId === person.id) : [];
  return (
    <fieldset className={styles.choice}>
      <legend className="field-label">Who Uses It</legend>
      <label className="check-label">
        <input
          type="radio"
          name={name}
          checked={projectId === null}
          onChange={() => onChange(null)}
        />
        Just Me · {dollars(singlePrice)}
      </label>
      <label className="check-label">
        <input
          type="radio"
          name={name}
          checked={projectId !== null}
          onChange={() => onChange(owned[0]?.id || "")}
        />
        A Project Team · {tier.seats} Seats · {dollars(tier.price)}
      </label>
      {projectId !== null &&
        (owned.length ? (
          <Field label="Project">
            <select value={projectId} onChange={event => onChange(event.target.value)}>
              {owned.map(project => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <p className="small muted">
            {person
              ? "Create a Foundry project first. A Project Team License is bought by the project's owner."
              : "Sign in to buy for a project you own."}
          </p>
        ))}
      {projectId !== null && (
        <p className="small muted">
          The project&apos;s owner and current members, up to {tier.seats}, can use it. A team
          license is bought with Buy Now, not the cart.
        </p>
      )}
    </fieldset>
  );
}

/** Library: what a Project Team License row means for this viewer, and seat choices for the owner. */
export function TeamLibraryInfo({
  entitlementId,
  team,
  onChanged
}: {
  entitlementId: string;
  team: TeamLibraryView;
  onChanged: () => void;
}) {
  const task = useTask();
  const [seats, setSeats] = useState<SeatsView>();
  const [chosen, setChosen] = useState<string[]>([]);
  const load = () =>
    void task.run(async () => {
      const view = await request<SeatsView>(seatsPath(entitlementId));
      setSeats(view);
      setChosen(
        view.people.flatMap(person =>
          person.chosen && person.membershipId ? [person.membershipId] : []
        )
      );
    });
  return (
    <div className={styles.library}>
      <p>
        <strong>Project Team License</strong> for {team.projectName} · {team.seatsInUse} of{" "}
        {team.seats} seats in use
      </p>
      {!team.seat && (
        <p className="small muted">
          {team.member
            ? "All seats are in use, so this product's files are not available to you. The project owner can give you a seat."
            : "You are no longer on this project, so its files are not available to you."}
        </p>
      )}
      {team.owner && !seats && (
        <button type="button" className="button subtle" disabled={task.pending} onClick={load}>
          Manage Seats
        </button>
      )}
      {seats && (
        <form
          className="form-stack"
          onSubmit={event => {
            event.preventDefault();
            void task.run(async () => {
              setSeats(
                await request<SeatsView>(seatsPath(entitlementId), "PUT", { membershipIds: chosen })
              );
              onChanged();
            }, "Seats updated.");
          }}
        >
          <p className="small muted">
            You hold the first seat. Choose up to {seats.seats - 1} members; anyone not chosen fills
            remaining seats in the order they joined.
          </p>
          <ul className={styles.people}>
            {seats.people.map(person => (
              <li key={person.profileId}>
                {person.owner ? (
                  <span>{person.name} (Owner)</span>
                ) : (
                  <label className="check-label">
                    <input
                      type="checkbox"
                      checked={chosen.includes(person.membershipId!)}
                      disabled={
                        !chosen.includes(person.membershipId!) && chosen.length >= seats.seats - 1
                      }
                      onChange={event =>
                        setChosen(current =>
                          event.target.checked
                            ? [...current, person.membershipId!]
                            : current.filter(id => id !== person.membershipId)
                        )
                      }
                    />
                    {person.name}
                  </label>
                )}
                <span className="small muted">{person.seat ? "Has a seat" : "No seat"}</span>
              </li>
            ))}
          </ul>
          <div className="actions">
            <button className="button" disabled={task.pending}>
              Save Seats
            </button>
            <button type="button" className="button subtle" onClick={() => setSeats(undefined)}>
              Close
            </button>
          </div>
        </form>
      )}
      <ErrorBox error={task.error} />
    </div>
  );
}
