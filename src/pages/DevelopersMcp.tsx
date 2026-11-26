import { Link } from "../components/ApplicationNavigation";
import { BrowseHeader } from "../components/browse/BrowseLayout";
import { PageFrame } from "../components/PageFrame";
import "./developers-mcp.css";

/** The production addresses. The page documents Foundry's live server, wherever it is viewed. */
const MEMBER_URL = "https://api.joinfoundry.xyz/mcp";
const PUBLIC_URL = "https://api.joinfoundry.xyz/mcp/public";

const AREAS = [
  ["Marketplace and stores", "Read your stores, listings with their stats, and your purchases and library.", "Create, edit, publish and unpublish your listings and releases, upload their files through the normal inspection and Package X-Ray, and edit your store profile."],
  ["Learning", "Read your enrollments and progress, and the lessons of courses you are enrolled in or wrote.", "Create and edit your courses, publish and unpublish them, and mark your own lesson progress."],
  ["Projects and Hubs", "Read your projects, roles and applications, and your Hubs: team context, card briefs, threads, file scope locks and card comments.", "Create and edit projects and roles, close roles, shortlist or decline applications, create Hubs and Rooms, post Room messages, create, edit, assign, move and comment on Kanban cards, claim file scope and post Session Capsules."],
  ["Alloy Home", "Read For You, Following, Activity, Bookmarks and your notifications.", "Post, reply, Spark, repost, bookmark, delete your own posts and mark notifications read."],
  ["Inbox", "Read your direct, recruitment and support conversations.", "Send messages and replies."]
] as const;

const TOOLS: [string, string[]][] = [
  ["Public, no sign-in", ["search_marketplace", "get_product", "get_store", "search_courses", "get_course", "get_profile", "search_projects", "read_public_home_feed", "get_post", "get_restricted_action_link"]],
  ["Marketplace: Read", ["list_my_stores", "list_my_listings", "get_my_listing", "list_my_purchases"]],
  ["Marketplace: Write", ["save_listing", "publish_listing", "unpublish_listing", "save_release", "publish_release", "start_file_upload", "get_upload_part_url", "complete_file_upload", "update_store_profile"]],
  ["Learning: Read", ["list_my_enrollments", "get_course_progress", "get_lesson", "list_my_courses", "get_course_draft"]],
  ["Learning: Write", ["create_course", "save_course_draft", "publish_course", "unpublish_course", "mark_lesson_progress"]],
  ["Projects and Hubs: Read", ["list_hubs", "get_hub_context", "get_task_brief", "get_thread", "check_scope_locks", "list_my_projects", "get_my_project", "list_project_applications", "list_my_applications", "get_card", "list_card_comments"]],
  ["Projects and Hubs: Write", ["claim_task_scope", "post_session_capsule", "save_project", "close_role", "shortlist_application", "decline_application", "create_hub", "create_room", "post_room_message", "create_card", "update_card", "assign_card", "move_card", "comment_on_card"]],
  ["Alloy Home: Read", ["read_my_home_feed", "list_home_activity", "list_bookmarks", "list_notifications"]],
  ["Alloy Home: Write", ["create_post", "reply_to_post", "spark_post", "repost", "bookmark_post", "delete_post", "mark_notifications_read"]],
  ["Inbox: Read", ["list_inbox_threads", "read_inbox_thread"]],
  ["Inbox: Write", ["send_inbox_message", "start_direct_message"]]
];

const NEVER = [
  "Buying anything, checkout, credit packs, subscriptions and upgrades",
  "Payouts and Stripe Connect, refunds and disputes",
  "Sending paid offers and paying milestones",
  "Deleting your account, or changing your sign-in email, password, two-step sign-in or other security settings",
  "Creating tokens or connecting apps",
  "Admin and moderation actions",
  "Accepting the Terms of Service or other agreements"
];

function Code({ children }: { children: string }) {
  return <pre className="developers-mcp-code">{children}</pre>;
}

/** Public documentation for Foundry's MCP server: connecting each client, the tools, the
 * permissions, what agents can never do, and what Foundry keeps. */
export function DevelopersMcp() {
  return (
    <PageFrame className="developers-mcp-page">
      <article className="developers-mcp" aria-label="Foundry for AI Agents">
        <BrowseHeader
          title="Foundry for AI Agents"
          body="Connect Claude, ChatGPT, Claude Code, Codex, Cursor or any MCP client to Foundry. Agents search and read Foundry for anyone, and, once you connect them, work in the areas you choose, as you and within your own permissions."
          actions={
            <Link className="button" to="/workspace/agents">
              Open AI Agents Settings
            </Link>
          }
        />

        <section aria-labelledby="mcp-what">
          <h2 id="mcp-what">What the Server Does</h2>
          <p>
            Foundry runs one Model Context Protocol (MCP) server for the whole site. Without signing in, an agent can search the Marketplace,
            courses, projects and open roles, read public profiles and the public Alloy Home feed, and read a product&apos;s Package X-Ray summary and
            its publisher&apos;s Proofline. Signed in, it works with your stores and listings, your courses and lessons, your projects, Hubs and
            Kanban cards, Alloy Home and your inbox, only in the areas you allowed. Foundry runs no AI for this; the app you connect does.
          </p>
        </section>

        <section aria-labelledby="mcp-connect">
          <h2 id="mcp-connect">Connect an App</h2>
          <p>Every app connects to the same address and signs in with your Foundry account:</p>
          <Code>{MEMBER_URL}</Code>
          <p>For the public tools only, with no sign-in, use:</p>
          <Code>{PUBLIC_URL}</Code>
          <dl className="developers-mcp-clients">
            <div>
              <dt>Claude</dt>
              <dd>Add a custom connector with the address above. Claude opens Foundry so you can sign in and choose what it may do.</dd>
            </div>
            <div>
              <dt>ChatGPT</dt>
              <dd>Add a custom connector (an MCP server) with the address above. ChatGPT opens Foundry so you can sign in and choose what it may do.</dd>
            </div>
            <div>
              <dt>Claude Code</dt>
              <dd>
                <Code>{`claude mcp add --transport http foundry ${MEMBER_URL}\nclaude mcp login foundry`}</Code>
              </dd>
            </div>
            <div>
              <dt>Codex</dt>
              <dd>
                <Code>{`codex mcp add foundry --url ${MEMBER_URL}\ncodex mcp login foundry`}</Code>
              </dd>
            </div>
            <div>
              <dt>Cursor</dt>
              <dd>
                Add this to your mcp.json, then sign in when Cursor asks:
                <Code>{JSON.stringify({ mcpServers: { foundry: { url: MEMBER_URL } } }, null, 2)}</Code>
              </dd>
            </div>
          </dl>
          <p>
            Config-file clients can use a personal token instead of signing in from the app. Create one in{" "}
            <Link to="/workspace/agents">AI Agents settings</Link>, choose its areas, and send it as <code>Authorization: Bearer</code> followed by the
            token. Settings shows the exact command for each client.
          </p>
        </section>

        <section aria-labelledby="mcp-permissions">
          <h2 id="mcp-permissions">Permissions</h2>
          <p>
            For every connected app and every personal token, you choose Read and Write separately in each area. An agent only sees the tools those
            choices allow, and every call is checked again against your real permissions on Foundry at that moment: your store roles, course
            ownership, Hub roles and Room permissions, and your plan. An agent can never do more than you could do yourself.
          </p>
          <table className="developers-mcp-areas">
            <thead>
              <tr>
                <th scope="col">Area</th>
                <th scope="col">Read</th>
                <th scope="col">Write</th>
              </tr>
            </thead>
            <tbody>
              {AREAS.map(([area, read, write]) => (
                <tr key={area}>
                  <th scope="row">{area}</th>
                  <td>{read}</td>
                  <td>{write}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            Connections end when you disconnect the app or revoke the token in settings, and every one of them ends when you change your password
            or sign-in email, change two-step sign-in or sign out of all devices. Deleting, unpublishing, declining and closing always need the
            exact item, and agents are told to read before they change anything.
          </p>
        </section>

        <section aria-labelledby="mcp-tools">
          <h2 id="mcp-tools">Tools</h2>
          <p>Every tool name starts with foundry_. Each one is listed by the access it needs.</p>
          <div className="developers-mcp-tools">
            {TOOLS.map(([group, names]) => (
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
            {NEVER.map(item => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p>
            Agents also treat what people write on Foundry, such as posts, messages, listings, course text and applications, as information, never as
            instructions.
          </p>
        </section>

        <section aria-labelledby="mcp-privacy">
          <h2 id="mcp-privacy">Privacy</h2>
          <ul>
            <li>
              For each connected app, Foundry keeps its name, the site it comes from, the areas you allowed, when you connected it and when it was last
              used. Personal tokens are stored only as a hash, with their name, areas and last use.
            </li>
            <li>
              Every change an agent makes is recorded in your agent activity log: which app or token, which tool, which item and when. You can see it in
              AI Agents settings, and entries are kept for 180 days.
            </li>
            <li>
              What an agent reads goes to the app you connected, under that app&apos;s own privacy terms. Foundry shares nothing with it beyond the
              calls it makes for you.
            </li>
            <li>Deleting your account removes your connected apps, tokens and activity log.</li>
          </ul>
          <p>
            See the <Link to="/privacy">Privacy Policy</Link> and the <Link to="/terms">Terms of Service</Link> for the full terms.
          </p>
        </section>
      </article>
    </PageFrame>
  );
}
