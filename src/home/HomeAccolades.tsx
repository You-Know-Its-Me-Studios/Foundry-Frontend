/** Extensible above-the-fold directory & accolade strip on the cold homepage.
 * Add new external directory badges or awards here as Foundry earns them. */
function McpLogoMark() {
  return (
    <svg
      className="front-accolade-mcp-logo"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="currentColor"
      fillRule="evenodd"
      aria-hidden="true"
    >
      <path d="M15.688 2.343a2.588 2.588 0 00-3.61 0l-9.626 9.44a.863.863 0 01-1.203 0 .823.823 0 010-1.18l9.626-9.44a4.313 4.313 0 016.016 0 4.116 4.116 0 011.204 3.54 4.3 4.3 0 013.609 1.18l.05.05a4.115 4.115 0 010 5.9l-8.706 8.537a.274.274 0 000 .393l1.788 1.754a.823.823 0 010 1.18.863.863 0 01-1.203 0l-1.788-1.753a1.92 1.92 0 010-2.754l8.706-8.538a2.47 2.47 0 000-3.54l-.05-.049a2.588 2.588 0 00-3.607-.003l-7.172 7.034-.002.002-.098.097a.863.863 0 01-1.204 0 .823.823 0 010-1.18l7.273-7.133a2.47 2.47 0 00-.003-3.537z" />
      <path d="M14.485 4.703a.823.823 0 000-1.18.863.863 0 00-1.204 0l-7.119 6.982a4.115 4.115 0 000 5.9 4.314 4.314 0 006.016 0l7.12-6.982a.823.823 0 000-1.18.863.863 0 00-1.204 0l-7.119 6.982a2.588 2.588 0 01-3.61 0 2.47 2.47 0 010-3.54l7.12-6.982z" />
    </svg>
  );
}

export function HomeAccolades() {
  return (
    <section className="front-accolades" aria-labelledby="front-accolades-label">
      <span id="front-accolades-label" className="front-accolades-label">
        Listed on
      </span>
      <div className="front-accolades-list">
        <a
          className="front-accolade-badge front-accolade-badge-saashub"
          href="https://www.saashub.com/joinfoundry-xyz?utm_source=badge&utm_campaign=badge&utm_content=joinfoundry-xyz&badge_variant=color&badge_kind=approved"
          target="_blank"
          rel="noopener noreferrer"
        >
          <img
            src="https://cdn-b.saashub.com/img/badges/approved-color.png?v=1"
            alt="JoinFoundry.xyz badge"
            width={144}
            height={48}
            style={{ maxWidth: 150 }}
            loading="eager"
            decoding="async"
          />
        </a>

        <a
          className="front-accolade-badge front-accolade-badge-mcp"
          href="https://mcpservers.org/servers/joinfoundry-xyz-mcp"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="JoinFoundry.xyz MCP Server listed on MCP Servers"
        >
          <McpLogoMark />
          <span className="front-accolade-mcp-copy">
            <span className="front-accolade-mcp-kicker">Listed on</span>
            <span className="front-accolade-mcp-name">MCP Servers</span>
          </span>
        </a>
      </div>
    </section>
  );
}
