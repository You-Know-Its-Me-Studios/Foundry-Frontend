import { Link, useNavigate } from "./ApplicationNavigation";

type Destination = { value: string; label: string; href?: string };

/** The same destinations remain available when a task needs a compact narrow layout. */
export function SectionNavigation({
  label,
  items,
  value,
  onChange
}: {
  label: string;
  items: Destination[];
  value: string;
  onChange?: (value: string) => void;
}) {
  const navigate = useNavigate();
  const select = (next: string) => {
    if (onChange) onChange(next);
    else {
      const destination = items.find(item => item.value === next)?.href;
      if (destination) navigate(destination);
    }
  };
  return (
    <div className="section-navigation">
      <div
        className="section-navigation-strip"
        role={onChange ? "group" : "navigation"}
        aria-label={label}
      >
        {items.map(item =>
          item.href ? (
            <Link
              key={item.value}
              to={item.href}
              aria-current={value === item.value ? "page" : undefined}
            >
              {item.label}
            </Link>
          ) : (
            <button
              type="button"
              key={item.value}
              aria-pressed={value === item.value}
              onClick={() => select(item.value)}
            >
              {item.label}
            </button>
          )
        )}
      </div>
      <label className="section-navigation-compact">
        <span>{label}</span>
        <select value={value} onChange={event => select(event.target.value)}>
          {items.map(item => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
