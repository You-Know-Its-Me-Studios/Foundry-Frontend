export function DayProgressSegments({
  durationDays,
  currentDay,
  shipped,
  showLabels = false,
}: {
  durationDays: number;
  currentDay: number;
  shipped: boolean;
  showLabels?: boolean;
}) {
  const count = Math.max(1, Math.min(30, durationDays));
  const renderLabels = showLabels && count <= 10;
  return (
    <div className="ms-seg-wrap">
      <div className="ms-seg-bar" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
        {Array.from({ length: count }, (_, idx) => {
          const day = idx + 1;
          const state = shipped
            ? "is-done"
            : day < currentDay
              ? "is-done"
              : day === currentDay
                ? "is-today"
                : "is-upcoming";
          return <span key={day} className={`ms-seg-unit ${state}`} title={`Day ${day}`} />;
        })}
      </div>
      {renderLabels && (
        <div className="ms-seg-labels" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
          {Array.from({ length: count }, (_, idx) => {
            const day = idx + 1;
            const isToday = !shipped && day === currentDay;
            const isShip = day === count;
            const label = isToday ? `D${day} TODAY` : isShip ? `D${day} SHIP` : `D${day}`;
            return (
              <span key={day} className={`ms-seg-label ${isToday ? "is-today" : ""}`}>
                {label}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
