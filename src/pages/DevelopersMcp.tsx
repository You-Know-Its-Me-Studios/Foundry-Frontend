import { Link } from "../components/ApplicationNavigation";
import { BrowseHeader } from "../components/browse/BrowseLayout";
import { PageFrame } from "../components/PageFrame";
import {
  DEVELOPERS_MCP_INTRO,
  DEVELOPERS_MCP_TITLE,
  MCP_AREAS,
  MCP_CLIENTS,
  MCP_ENDING,
  MCP_MEMBER_URL,
  MCP_NEVER,
  MCP_PERMISSIONS,
  MCP_PRIVACY,
  MCP_PUBLIC_URL,
  MCP_TOOLS,
  MCP_UNTRUSTED,
  MCP_WHAT
} from "../content/developers-mcp";
import "./developers-mcp.css";

function Code({ children }: { children: string }) {
  return <pre className="developers-mcp-code">{children}</pre>;
}

/** Public documentation for Foundry's MCP server: connecting each client, the tools, the
 * permissions, what agents can never do, and what Foundry keeps. */
export function DevelopersMcp() {
  return (
    <PageFrame className="developers-mcp-page">
      <article className="developers-mcp" aria-label={DEVELOPERS_MCP_TITLE}>
        <BrowseHeader
          title={DEVELOPERS_MCP_TITLE}
          body={DEVELOPERS_MCP_INTRO}
          actions={
            <Link className="button" to="/workspace/agents">
              Open AI Agents Settings
            </Link>
          }
        />

        <section aria-labelledby="mcp-what">
          <h2 id="mcp-what">What the Server Does</h2>
          <p>{MCP_WHAT}</p>
        </section>

        <section aria-labelledby="mcp-connect">
          <h2 id="mcp-connect">Connect an App</h2>
          <p>Every app connects to the same address and signs in with your Foundry account:</p>
          <Code>{MCP_MEMBER_URL}</Code>
          <p>For the public tools only, with no sign-in, use:</p>
          <Code>{MCP_PUBLIC_URL}</Code>
          <dl className="developers-mcp-clients">
            {MCP_CLIENTS.map(client => (
              <div key={client.name}>
                <dt>{client.name}</dt>
                <dd>
                  {client.text}
                  {client.code && <Code>{client.code}</Code>}
                </dd>
              </div>
            ))}
          </dl>
          <p>
            Config-file clients can use a personal token instead of signing in from the app. Create one in{" "}
            <Link to="/workspace/agents">AI Agents settings</Link>, choose its areas, and send it as <code>Authorization: Bearer</code> followed by the
            token. Settings shows the exact command for each client.
          </p>
        </section>

        <section aria-labelledby="mcp-permissions">
          <h2 id="mcp-permissions">Permissions</h2>
          <p>{MCP_PERMISSIONS}</p>
          <table className="developers-mcp-areas">
            <thead>
              <tr>
                <th scope="col">Area</th>
                <th scope="col">Read</th>
                <th scope="col">Write</th>
              </tr>
            </thead>
            <tbody>
              {MCP_AREAS.map(([area, read, write]) => (
                <tr key={area}>
                  <th scope="row">{area}</th>
                  <td>{read}</td>
                  <td>{write}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>{MCP_ENDING}</p>
        </section>

        <section aria-labelledby="mcp-tools">
          <h2 id="mcp-tools">Tools</h2>
          <p>Every tool name starts with foundry_. Each one is listed by the access it needs.</p>
          <div className="developers-mcp-tools">
            {MCP_TOOLS.map(([group, names]) => (
              <div key={group}>
                <h3>{group}</h3>
                <ul>
                  {names.map(name => (
                    <li key={name}>
                      <code>foundry_{name}</code>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="mcp-never">
          <h2 id="mcp-never">What Agents Can Never Do</h2>
          <p>No area and no token allows these. When you ask an agent for one, it gives you the Foundry page where you can do it yourself.</p>
          <ul>
            {MCP_NEVER.map(item => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p>{MCP_UNTRUSTED}</p>
        </section>

        <section aria-labelledby="mcp-privacy">
          <h2 id="mcp-privacy">Privacy</h2>
          <ul>
            {MCP_PRIVACY.map(item => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p>
            See the <Link to="/privacy">Privacy Policy</Link> and the <Link to="/terms">Terms of Service</Link> for the full terms.
          </p>
        </section>
      </article>
    </PageFrame>
  );
}
