import type { ConstellationPetal, GrowthStage } from "./api";
import "./kids.css";

const STAGE_LABEL: Record<GrowthStage, string> = {
  emerging: "Emerging",
  exploring: "Exploring",
  confident: "Confident",
  teaching: "Teaching Others",
};

const STAGE_RADIUS: Record<GrowthStage, number> = {
  emerging: 36,
  exploring: 56,
  confident: 76,
  teaching: 94,
};

/**
 * Layer 1: The Developmental Constellation (6-Petal Growth Bloom).
 * Visualizes personal growth momentum across 6 developmental petals with zero grades or peer percentiles.
 */
export function ConstellationBloom({ petals }: { petals: ConstellationPetal[] }) {
  const cx = 140;
  const cy = 140;

  return (
    <div className="kids-constellation-wrap">
      <svg
        className="kids-constellation-svg"
        viewBox="0 0 280 280"
        role="img"
        aria-label="Developmental Constellation Growth Bloom across six learning domains"
      >
        {/* Subtle concentric growth rings */}
        {[36, 56, 76, 94].map((r, i) => (
          <circle
            key={r}
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke="rgba(30, 41, 59, 0.1)"
            strokeDasharray={i < 3 ? "3 4" : undefined}
            strokeWidth="1.2"
          />
        ))}
        {/* Six organic petals */}
        {petals.map((petal, idx) => {
          const angle = (-90 + idx * 60) * (Math.PI / 180);
          const length = STAGE_RADIUS[petal.stage];
          const tipX = cx + Math.cos(angle) * length;
          const tipY = cy + Math.sin(angle) * length;
          const leftAngle = angle - 0.34;
          const rightAngle = angle + 0.34;
          const ctrlR = length * 0.62;
          const lx = cx + Math.cos(leftAngle) * ctrlR;
          const ly = cy + Math.sin(leftAngle) * ctrlR;
          const rx = cx + Math.cos(rightAngle) * ctrlR;
          const ry = cy + Math.sin(rightAngle) * ctrlR;
          const d = `M ${cx} ${cy} Q ${lx} ${ly} ${tipX} ${tipY} Q ${rx} ${ry} ${cx} ${cy} Z`;
          const labelX = cx + Math.cos(angle) * 116;
          const labelY = cy + Math.sin(angle) * 116;
          return (
            <g key={petal.id}>
              <path d={d} fill={petal.color} fillOpacity="0.68" stroke={petal.color} strokeWidth="2" />
              <circle cx={tipX} cy={tipY} r="4.5" fill={petal.color} />
              <text
                x={labelX}
                y={labelY}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="10"
                fontWeight="700"
                fill="currentColor"
              >
                {petal.label.split(" ")[0]}
              </text>
            </g>
          );
        })}
        <circle cx={cx} cy={cy} r="13" fill="#fffdf8" stroke="#0f766e" strokeWidth="2.5" />
      </svg>

      <div className="kids-petal-list">
        {petals.map(petal => (
          <div className="kids-petal-item" key={petal.id}>
            <div className="kids-row-between">
              <strong>{petal.label}</strong>
              <span className="kids-pill" style={{ background: `${petal.color}24`, color: "#1e293b" }}>
                {STAGE_LABEL[petal.stage]}
              </span>
            </div>
            <span className="kids-muted" style={{ fontSize: "0.82rem" }}>
              {petal.evidenceCount > 0
                ? `${petal.evidenceCount} playful ${petal.evidenceCount === 1 ? "discovery" : "discoveries"} observed`
                : "Ready for first adventure"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
