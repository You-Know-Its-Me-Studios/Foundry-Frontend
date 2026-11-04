import type { Profile } from "../domain/models";
import { Field } from "./ui";
import { DisciplineSelect } from "./CollaborationFields";
import { ProfileSelection } from "./ProfileSelection";
export function focusProfileField(key?: string) {
  requestAnimationFrame(() => {
    const fields = [...document.querySelectorAll<HTMLElement>("[data-field]")];
    const field =
      fields.find((el) => el.dataset.field === key) ||
      fields.find((el) => el.querySelector("[aria-invalid=true]"));
    field
      ?.querySelector<HTMLElement>("input,textarea,select,summary,button")
      ?.focus();
  });
}
export function ProfileBasics({
  value,
  onChange,
  errors,
  publication,
  compact = false,
}: {
  value: Profile;
  onChange: (v: Partial<Profile>) => void;
  errors: Record<string, string>;
  publication: boolean;
  compact?: boolean;
}) {
  return (
    <>
      <Field
        name="headline"
        label="Headline"
        required={publication}
        error={errors.headline}
        hint={`For example, Indie Game Developer. ${publication ? "3–200 characters." : "Up to 200 characters; at least 3 to publish."}`}
      >
        <input
          value={value.headline}
          onChange={(e) => onChange({ headline: e.target.value })}
        />
      </Field>
      <Field
        name="bio"
        label="Bio"
        required={publication}
        error={errors.bio}
        hint={
          publication
            ? "20–12,000 characters. Describe your work and what you would like to contribute."
            : "Up to 12,000 characters; at least 20 to publish."
        }
      >
        <textarea
          rows={5}
          value={value.bio}
          onChange={(e) => onChange({ bio: e.target.value })}
        />
      </Field>
      {compact ? <ProfileSelection label="Disciplines" values={value.disciplines.map(discipline => ({ value: discipline, label: discipline }))} onRemove={discipline => onChange({ disciplines: value.disciplines.filter(item => item !== discipline) })} error={errors.disciplines}>
        <DisciplineSelect value={value.disciplines} onChange={disciplines => onChange({ disciplines })} required={publication && !value.portfolio.length} />
      </ProfileSelection> : <DisciplineSelect
        name="disciplines"
        value={value.disciplines}
        onChange={(disciplines) => onChange({ disciplines })}
        error={errors.disciplines}
        required={publication && !value.portfolio.length}
        hint={
          publication && !errors.disciplines
            ? "Choose at least one discipline, or add a work sample in your profile."
            : undefined
        }
      />}
    </>
  );
}
