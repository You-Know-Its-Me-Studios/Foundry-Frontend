export type FlywheelNodeId = "core" | "alloy" | "live" | "pass" | "creator" | "complete";

export const FLYWHEEL_CALLOUTS: Record<FlywheelNodeId, string> = {
  core: "Free Core: one account to build, host, playtest, and sell.",
  alloy: "Alloy Suite: team rooms, Amity AI, and review portals ship builds into Live.",
  live: "Live Suite: streams and replays bring players into Glint.",
  pass: "Player Pass: unlimited Glint play and ad-free streams turn viewers into fans.",
  creator: "Creator Suite: sells games, tools, and courses, feeding telemetry and feedback back to Alloy.",
  complete: "Foundry Complete: all 4 suites for $39/mo, with Commerce and Live fees at 3%."
};

export function FoundryFlywheel({
  active,
  pinned,
  onHover,
  onLeave,
  onPin
}: {
  active: FlywheelNodeId;
  pinned: FlywheelNodeId;
  onHover: (id: FlywheelNodeId) => void;
  onLeave: () => void;
  onPin: (id: FlywheelNodeId) => void;
}) {
  const all = active === "complete";
  const on = (a: FlywheelNodeId, b?: FlywheelNodeId) =>
    all || active === a || (b !== undefined && active === b) ? "on" : "";

  return (
    <section className="front-flywheel" aria-label="Foundry platform flywheel">
      <div className="front-flywheel-stage">
        <svg
          className="front-flywheel-svg"
          viewBox="0 0 600 600"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <filter
              id="foundry-flywheel-boil-0"
              x="-8%"
              y="-8%"
              width="116%"
              height="116%"
              colorInterpolationFilters="sRGB"
            >
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.016"
                numOctaves={2}
                seed={3}
                result="n"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="n"
                scale={1.4}
                xChannelSelector="R"
                yChannelSelector="G"
                result="d"
              />
            </filter>
            <filter
              id="foundry-flywheel-boil-1"
              x="-8%"
              y="-8%"
              width="116%"
              height="116%"
              colorInterpolationFilters="sRGB"
            >
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.016"
                numOctaves={2}
                seed={11}
                result="n"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="n"
                scale={1.4}
                xChannelSelector="R"
                yChannelSelector="G"
                result="d"
              />
            </filter>
            <filter
              id="foundry-flywheel-boil-2"
              x="-8%"
              y="-8%"
              width="116%"
              height="116%"
              colorInterpolationFilters="sRGB"
            >
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.016"
                numOctaves={2}
                seed={27}
                result="n"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="n"
                scale={1.4}
                xChannelSelector="R"
                yChannelSelector="G"
                result="d"
              />
            </filter>
          </defs>

          <g className="front-flywheel-boil">
            <g className={`fw-rg ${all ? "on" : ""}`}>
              <path
                className="fw-hl"
                d="M371.8 102.7A210 210 0 0 1 227.9 498.1A211.6 211.6 0 1 1 405.8 116.7"
              />
              <path
                className="fw-ln"
                d="M371.8 102.7A210 210 0 0 1 227.9 498.1A211.6 211.6 0 1 1 405.8 116.7"
              />
            </g>

            {/* Clockwise flywheel arcs between suites */}
            <g className={`fw-ar ${on("alloy", "live")}`}>
              <path className="fw-hl" d="M385.7 108.3A210 210 0 0 1 491.7 214.3" />
              <path className="fw-ln" d="M385.7 108.3A210 210 0 0 1 491.7 214.3" />
              <path className="fw-ln" d="M492.3 202.3L491.7 214.3L482.4 206.8" />
            </g>
            <g className={`fw-ar ${on("live", "pass")}`}>
              <path className="fw-hl" d="M491.7 385.7A210 210 0 0 1 385.7 491.7" />
              <path className="fw-ln" d="M491.7 385.7A210 210 0 0 1 385.7 491.7" />
              <path className="fw-ln" d="M397.7 492.3L385.7 491.7L393.2 482.4" />
            </g>
            <g className={`fw-ar ${on("pass", "creator")}`}>
              <path className="fw-hl" d="M214.3 491.7A210 210 0 0 1 108.3 385.7" />
              <path className="fw-ln" d="M214.3 491.7A210 210 0 0 1 108.3 385.7" />
              <path className="fw-ln" d="M107.7 397.7L108.3 385.7L117.6 393.2" />
            </g>
            <g className={`fw-ar ${on("creator", "alloy")}`}>
              <path className="fw-hl" d="M108.3 214.3A210 210 0 0 1 214.3 108.3" />
              <path className="fw-ln" d="M108.3 214.3A210 210 0 0 1 214.3 108.3" />
              <path className="fw-ln" d="M202.3 107.7L214.3 108.3L206.8 117.6" />
            </g>

            {/* Dashed inward spokes connecting each suite to Free Core */}
            <g className={`fw-sp ${on("alloy", "core")}`}>
              <path className="fw-hl" d="M300 163L300 215" />
              <path className="fw-ln fw-dash" d="M300 163L300 215" />
              <path className="fw-ln" d="M304.1 207L300 215L295.9 207" />
            </g>
            <g className={`fw-sp ${on("live", "core")}`}>
              <path className="fw-hl" d="M437 300L385 300" />
              <path className="fw-ln fw-dash" d="M437 300L385 300" />
              <path className="fw-ln" d="M393 304.1L385 300L393 295.9" />
            </g>
            <g className={`fw-sp ${on("pass", "core")}`}>
              <path className="fw-hl" d="M300 437L300 385" />
              <path className="fw-ln fw-dash" d="M300 437L300 385" />
              <path className="fw-ln" d="M295.9 393L300 385L304.1 393" />
            </g>
            <g className={`fw-sp ${on("creator", "core")}`}>
              <path className="fw-hl" d="M163 300L215 300" />
              <path className="fw-ln fw-dash" d="M163 300L215 300" />
              <path className="fw-ln" d="M207 295.9L215 300L207 304.1" />
            </g>
          </g>

          {/* Crisp unboiled circle fills underneath the boiled hand-inked strokes */}
          <g className="front-flywheel-fills">
            <g className={`fw-nd ${on("alloy")}`}>
              <circle className="fw-fill" cx={300} cy={90} r={66} />
            </g>
            <g className={`fw-nd ${on("live")}`}>
              <circle className="fw-fill" cx={510} cy={300} r={66} />
            </g>
            <g className={`fw-nd ${on("pass")}`}>
              <circle className="fw-fill" cx={300} cy={510} r={66} />
            </g>
            <g className={`fw-nd ${on("creator")}`}>
              <circle className="fw-fill" cx={90} cy={300} r={66} />
            </g>
            <g className={`fw-nd fw-hub ${on("core")}`}>
              <circle className="fw-fill" cx={300} cy={300} r={78} />
            </g>
          </g>

          {/* Subtle line-boiled outlines on top */}
          <g className="front-flywheel-boil">
            <g className={`fw-nd ${on("alloy")}`}>
              <path
                className="fw-ln"
                d="M267 32.8A66 66 0 0 1 333.6 148.3A68.6 68.6 0 1 1 285.7 22.9"
              />
            </g>
            <g className={`fw-nd ${on("live")}`}>
              <path
                className="fw-ln"
                d="M518 234.5A66 66 0 0 1 501.8 366.8A68.6 68.6 0 1 1 539 237.8"
              />
            </g>
            <g className={`fw-nd ${on("pass")}`}>
              <path
                className="fw-ln"
                d="M345.8 462.5A66 66 0 0 1 253.2 558.4A68.6 68.6 0 1 1 360.6 477.8"
              />
            </g>
            <g className={`fw-nd ${on("creator")}`}>
              <path
                className="fw-ln"
                d="M155.2 289.7A66 66 0 0 1 23.5 310.5A68.6 68.6 0 1 1 157.8 310.7"
              />
            </g>
            <g className={`fw-nd fw-hub ${on("core")}`}>
              <path
                className="fw-ln"
                d="M240.2 249.9A78 78 0 0 1 360.7 350.9A80.4 80.4 0 1 1 259.8 230.4"
              />
              <path
                className="fw-ln fw-thin"
                d="M354.4 345.6A71 71 0 0 1 245.1 253.9A72.4 72.4 0 1 1 344.6 357.1"
              />
            </g>
          </g>
        </svg>

        <span className={`fw-arc-label ${on("alloy", "live")}`} style={{ left: "82.06%", top: "17.94%" }}>
          feeds builds
        </span>
        <span className={`fw-arc-label ${on("live", "pass")}`} style={{ left: "82.06%", top: "82.06%" }}>
          draws audience
        </span>
        <span className={`fw-arc-label ${on("pass", "creator")}`} style={{ left: "17.94%", top: "82.06%" }}>
          builds fans &amp; proof
        </span>
        <span className={`fw-arc-label ${on("creator", "alloy")}`} style={{ left: "17.94%", top: "17.94%" }}>
          telemetry &amp; feedback
        </span>

        <button
          className={`fw-node fw-node-hub ${on("core")}`}
          type="button"
          style={{ left: "50%", top: "50%" }}
          aria-pressed={pinned === "core"}
          onMouseEnter={() => onHover("core")}
          onMouseLeave={onLeave}
          onFocus={() => onHover("core")}
          onBlur={onLeave}
          onClick={() => onPin("core")}
        >
          <span className="fw-nm">Free Core</span>
          <span className="fw-bl">One account. Build, host, test, sell.</span>
          <span className="fw-pr">$0</span>
        </button>

        <button
          className={`fw-node ${on("alloy")}`}
          type="button"
          style={{ left: "50%", top: "15%" }}
          aria-pressed={pinned === "alloy"}
          onMouseEnter={() => onHover("alloy")}
          onMouseLeave={onLeave}
          onFocus={() => onHover("alloy")}
          onBlur={onLeave}
          onClick={() => onPin("alloy")}
        >
          <span className="fw-nm">Alloy Suite</span>
          <span className="fw-bl">Build with teams + AI</span>
          <span className="fw-pr">$15/mo</span>
        </button>

        <button
          className={`fw-node ${on("live")}`}
          type="button"
          style={{ left: "85%", top: "50%" }}
          aria-pressed={pinned === "live"}
          onMouseEnter={() => onHover("live")}
          onMouseLeave={onLeave}
          onFocus={() => onHover("live")}
          onBlur={onLeave}
          onClick={() => onPin("live")}
        >
          <span className="fw-nm">Live Suite</span>
          <span className="fw-bl">Stream &amp; build in public</span>
          <span className="fw-pr">$15/mo</span>
        </button>

        <button
          className={`fw-node ${on("pass")}`}
          type="button"
          style={{ left: "50%", top: "85%" }}
          aria-pressed={pinned === "pass"}
          onMouseEnter={() => onHover("pass")}
          onMouseLeave={onLeave}
          onFocus={() => onHover("pass")}
          onBlur={onLeave}
          onClick={() => onPin("pass")}
        >
          <span className="fw-nm">Player Pass</span>
          <span className="fw-bl">Play on Glint, watch &amp; test</span>
          <span className="fw-pr">$3.99/mo</span>
        </button>

        <button
          className={`fw-node ${on("creator")}`}
          type="button"
          style={{ left: "15%", top: "50%" }}
          aria-pressed={pinned === "creator"}
          onMouseEnter={() => onHover("creator")}
          onMouseLeave={onLeave}
          onFocus={() => onHover("creator")}
          onBlur={onLeave}
          onClick={() => onPin("creator")}
        >
          <span className="fw-nm">Creator Suite</span>
          <span className="fw-bl">Sell games, tools &amp; courses</span>
          <span className="fw-pr">$15/mo</span>
        </button>
      </div>

      <p className="front-flywheel-callout" aria-live="polite">
        {FLYWHEEL_CALLOUTS[active]}
      </p>
    </section>
  );
}
