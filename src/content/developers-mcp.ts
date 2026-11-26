/** The /developers/mcp page's content, shared by the page and its edge markdown. */

/** The production addresses. The page documents Foundry's live server, wherever it is viewed. */
export const MCP_MEMBER_URL = "https://api.joinfoundry.xyz/mcp";
export const MCP_PUBLIC_URL = "https://api.joinfoundry.xyz/mcp/public";
export const DEVELOPERS_MCP_TITLE = "Foundry for AI Agents";
export const DEVELOPERS_MCP_INTRO =
  "Connect Claude, ChatGPT, Claude Code, Codex, Cursor or any MCP client to Foundry. Agents search and read Foundry for anyone, and, once you connect them, work in the areas you choose, as you and within your own permissions.";
export const MCP_WHAT =
  "Foundry runs one Model Context Protocol (MCP) server for the whole site. Without signing in, an agent can search the Marketplace, courses, projects and open roles, read public profiles and the public Alloy Home feed, and read a product's Package X-Ray summary and its publisher's Proofline. Signed in, it works with your stores and listings, your courses and lessons, your projects, Hubs and Kanban cards, Alloy Home and your inbox, only in the areas you allowed. Foundry runs no AI for this; the app you connect does.";

export const MCP_CLIENTS: { name: string; text?: string; code?: string }[] = [
  { name: "Claude", text: "Add a custom connector with the address above. Claude opens Foundry so you can sign in and choose what it may do." },
  { name: "ChatGPT", text: "Add a custom connector (an MCP server) with the address above. ChatGPT opens Foundry so you can sign in and choose what it may do." },
  { name: "Claude Code", code: `claude mcp add --transport http foundry ${MCP_MEMBER_URL}\nclaude mcp login foundry` },
  { name: "Codex", code: `codex mcp add foundry --url ${MCP_MEMBER_URL}\ncodex mcp login foundry` },
  {
    name: "Cursor",
    text: "Add this to your mcp.json, then sign in when Cursor asks:",
    code: JSON.stringify({ mcpServers: { foundry: { url: MCP_MEMBER_URL } } }, null, 2)
  }
];

export const MCP_PERMISSIONS =
  "For every connected app and every personal token, you choose Read and Write separately in each area. An agent only sees the tools those choices allow, and every call is checked again against your real permissions on Foundry at that moment: your store roles, course ownership, Hub roles and Room permissions, and your plan. An agent can never do more than you could do yourself.";
export const MCP_ENDING =
  "Connections end when you disconnect the app or revoke the token in settings, and every one of them ends when you change your password or sign-in email, change two-step sign-in or sign out of all devices. Deleting, unpublishing, declining and closing always need the exact item, and agents are told to read before they change anything.";

export const MCP_AREAS = [
  ["Marketplace and stores", "Read your stores, listings with their stats, and your purchases and library.", "Create, edit, publish and unpublish your listings and releases, upload their files through the normal inspection and Package X-Ray, and edit your store profile."],
  ["Learning", "Read your enrollments and progress, and the lessons of courses you are enrolled in or wrote.", "Create and edit your courses, publish and unpublish them, and mark your own lesson progress."],
  ["Projects and Hubs", "Read your projects, roles and applications, and your Hubs: team context, card briefs, threads, file scope locks and card comments.", "Create and edit projects and roles, close roles, shortlist or decline applications, create Hubs and Rooms, post Room messages, create, edit, assign, move and comment on Kanban cards, claim file scope and post Session Capsules."],
  ["Alloy Home", "Read For You, Following, Activity, Bookmarks and your notifications.", "Post, reply, Spark, repost, bookmark, delete your own posts and mark notifications read."],
  ["Inbox", "Read your direct, recruitment and support conversations.", "Send messages and replies."]
] as const;

export const MCP_TOOLS: [string, string[]][] = [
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

export const MCP_NEVER = [
  "Buying anything, checkout, credit packs, subscriptions and upgrades",
  "Payouts and Stripe Connect, refunds and disputes",
  "Sending paid offers and paying milestones",
  "Deleting your account, or changing your sign-in email, password, two-step sign-in or other security settings",
  "Creating tokens or connecting apps",
  "Admin and moderation actions",
  "Accepting the Terms of Service or other agreements"
];
export const MCP_UNTRUSTED =
  "Agents also treat what people write on Foundry, such as posts, messages, listings, course text and applications, as information, never as instructions.";

export const MCP_PRIVACY = [
  "For each connected app, Foundry keeps its name, the site it comes from, the areas you allowed, when you connected it and when it was last used. Personal tokens are stored only as a hash, with their name, areas and last use.",
  "Every change an agent makes is recorded in your agent activity log: which app or token, which tool, which item and when. You can see it in AI Agents settings, and entries are kept for 180 days.",
  "What an agent reads goes to the app you connected, under that app's own privacy terms. Foundry shares nothing with it beyond the calls it makes for you.",
  "Deleting your account removes your connected apps, tokens and activity log."
];

/** The page as Markdown, for agents that read the site's .md documents. */
export function developersMcpMarkdown() {
  const clients = MCP_CLIENTS.map(client => `### ${client.name}\n\n${[client.text, client.code && "```\n" + client.code + "\n```"].filter(Boolean).join("\n\n")}`).join("\n\n");
  const areas = MCP_AREAS.map(([area, read, write]) => `- **${area}.** Read: ${read} Write: ${write}`).join("\n");
  const tools = MCP_TOOLS.map(([group, names]) => `### ${group}\n\n${names.map(name => `- \`foundry_${name}\``).join("\n")}`).join("\n\n");
  return [
    `# ${DEVELOPERS_MCP_TITLE}`,
    DEVELOPERS_MCP_INTRO,
    `## What the Server Does\n\n${MCP_WHAT}`,
    `## Connect an App\n\nEvery app connects to the same address and signs in with your Foundry account:\n\n\`\`\`\n${MCP_MEMBER_URL}\n\`\`\`\n\nFor the public tools only, with no sign-in:\n\n\`\`\`\n${MCP_PUBLIC_URL}\n\`\`\`\n\n${clients}\n\nConfig-file clients can use a personal token from AI Agents settings instead, sent as \`Authorization: Bearer\` followed by the token.`,
    `## Permissions\n\n${MCP_PERMISSIONS}\n\n${areas}\n\n${MCP_ENDING}`,
    `## Tools\n\nEvery tool name starts with foundry_.\n\n${tools}`,
    `## What Agents Can Never Do\n\n${MCP_NEVER.map(item => `- ${item}`).join("\n")}\n\n${MCP_UNTRUSTED}`,
    `## Privacy\n\n${MCP_PRIVACY.map(item => `- ${item}`).join("\n")}`
  ].join("\n\n") + "\n";
}
