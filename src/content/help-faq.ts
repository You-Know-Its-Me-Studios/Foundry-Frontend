import { CANONICAL_ORIGIN } from "../domain/public-routes.ts";

export type HelpFaqToken =
  | string
  | { label: string; to: string }
  | { label: string; mailto: string };

export interface HelpFaqItem {
  question: string;
  parts: HelpFaqToken[];
}

export interface HelpFaqGroup {
  id: string;
  title: string;
  items: HelpFaqItem[];
}

export function buildHelpFaq(
  supportEmail = "support@joinfoundry.xyz",
  legalEmail = "legal@joinfoundry.xyz"
): HelpFaqGroup[] {
  const supportLink: HelpFaqToken = { label: supportEmail, mailto: `mailto:${supportEmail}` };
  const legalLink: HelpFaqToken = { label: legalEmail, mailto: `mailto:${legalEmail}` };

  return [
    {
      id: "accounts",
      title: "Accounts and Profiles",
      items: [
        {
          question: "How Do I Join?",
          parts: [
            "Create a free account with email and password, Google, or GitHub. You must be at least 18. Verify your email before applying, inviting people, or publishing. ",
            { label: "Create an Account", to: "/register" }
          ]
        },
        {
          question: "Can I Recruit and Contribute?",
          parts: [
            "Yes. The same account can own projects and join other teams. Your workspace separates owned projects, joined projects, and incoming and outgoing recruitment."
          ]
        },
        {
          question: "What Belongs on My Profile?",
          parts: [
            "Add relevant work samples, your contribution to team releases, disciplines, tools, experience, and availability. Tool proficiency is self-assessed. Choose your arrangements in What I'm Open To under ",
            { label: "Profile & Resume", to: "/workspace/profile" },
            "."
          ]
        },
        {
          question: "How Do I Earn the Proofline Badge?",
          parts: [
            "Proofline is awarded automatically once you meet four requirements: a verified identity, shipped work, member traction (5 unique members across your work, or an accepted team role on a public project), and a complete profile in good standing. It cannot be bought, and it is removed automatically if you no longer meet those requirements. Track your progress in ",
            { label: "Profile & Resume", to: "/workspace/profile" },
            ". ",
            { label: "About Proofline", to: "/help/foundry/profiles-and-proofline" }
          ]
        },
        {
          question: "How Do I Recover Access?",
          parts: [
            "Choose ",
            { label: "Forgot password?", to: "/forgot-password" },
            " to enable email sign-in or replace a password. Google, GitHub, and enabled email sign-in access the same account. You can also sign in with a connected provider and choose Enable Email Sign-In in ",
            { label: "Account & Sign-In", to: "/workspace/account" },
            ". Link an additional provider while signed in. If a provider reports an existing account, sign in to that account before linking it."
          ]
        }
      ]
    },
    {
      id: "discovery",
      title: "Finding People and Projects",
      items: [
        {
          question: "How Do Filters Match?",
          parts: [
            "Picking multiple options inside one filter matches any of them, while different filters narrow results together. Weekly-hour filters match overlapping hour ranges, and flexible availability is filtered separately from set hours. Discipline and workload filters must match the same project role."
          ]
        },
        {
          question: "How Should I Evaluate a Match?",
          parts: [
            "Compare work samples, responsibilities, declared skills, available hours, working windows, and compensation conditions. A listed timezone does not promise call availability."
          ]
        },
        {
          question: "Can I Save Opportunities?",
          parts: [
            "Use Save on a project, role, or person, then open ",
            { label: "Bookmarks", to: "/workspace/saved" },
            " to organize saved listings, add private notes, set follow-up dates, and manage saved searches."
          ]
        }
      ]
    },
    {
      id: "projects",
      title: "Publishing and Recruitment",
      items: [
        {
          question: "What Early Work Do I Need Before Publishing?",
          parts: [
            "Include a clear brief, a next milestone, and something people can inspect, such as a prototype, walkthrough, working UI, finished assets, or design docs. A cover image alone is not enough, and research or planning projects still need initial notes and a specific role to fill."
          ]
        },
        {
          question: "Can I Save an Unfinished Project?",
          parts: [
            "Yes. ",
            { label: "Create a Draft", to: "/projects/new" },
            ", save it, and resume from ",
            { label: "Projects", to: "/workspace/projects" },
            ". The publication checklist explains any missing recruitment requirements. Keep private supporting evidence distinct from public evidence."
          ]
        },
        {
          question: "Why Can't I Apply?",
          parts: [
            "Check the role and recruitment status. Invite Only projects do not accept open applications, and projects set to Reviewing Applications, Paused, Filled, or Closed are not taking new applications. Open to Interest projects accept free interest messages before formal applications open. You also cannot apply if you are already on the team, have an open application for that role, are blocked, or have not verified your email."
          ]
        },
        {
          question: "What Happens After I Apply?",
          parts: [
            "Your application appears in ",
            { label: "Recruitment", to: "/workspace/recruitment" },
            ". The owner can review your examples, shortlist or decline, start a conversation, and propose terms. You can withdraw where the application still allows it. An invitation starts a conversation; it does not automatically add you to the team."
          ]
        },
        {
          question: "What if an Offer Changes?",
          parts: [
            "Review the latest offer terms, including any mixed pay or conditions. If the owner sends a revised offer, you have to accept the new version before it takes effect. Once you accept an offer, you are added to the team and the terms cannot be changed without your agreement."
          ]
        },
        {
          question: "How Do I Pause Recruitment?",
          parts: [
            "Open your project's management settings and change Recruitment Status. Existing applications, invites, offers, and team members stay intact, while new applications are paused on the public project page."
          ]
        }
      ]
    },
    {
      id: "work",
      title: "Communication and Working Together",
      items: [
        {
          question: "Where Are Conversations and Updates?",
          parts: [
            { label: "Inbox", to: "/alloy/messages" },
            " in Alloy holds your one-on-one and group conversations. Hub and Room conversations are under ",
            { label: "Hubs", to: "/alloy/communities" },
            ", and ",
            { label: "Amity AI", to: "/help/alloy/amity" },
            " opens from the top bar on Foundry, Alloy, and Glint Studio. Project, recruitment, and support conversations open from the project, application, or support request they belong to. Project owners publish updates and manage milestones from project management."
          ]
        },
        {
          question: "What Should We Agree Before Work Starts?",
          parts: [
            "Confirm deliverables, hours, review cadence, required tools and usage costs, access, compensation conditions, ownership, credit, portfolio use, and departure arrangements. If a role includes mentoring, state what support the mentor will provide."
          ]
        },
        {
          question: "Can I Share Private Attachments?",
          parts: [
            "Attach files directly inside the project, application, or message where you want to share them. Only people who can view that item can open the file, while public project files are visible to everyone. Unlink an attachment before deleting it, and keep in mind that anyone who already downloaded a file keeps their copy."
          ]
        },
        {
          question: "What Does a Confirmed Contribution Mean?",
          parts: [
            "A collaborator confirms the specific work listed on a project or deliverable, not every skill on someone's profile. Request a correction or report the entry if it misrepresents the work."
          ]
        }
      ]
    },
    {
      id: "costs",
      title: "Free Access and Payments",
      items: [
        {
          question: "What Can I Do for Free?",
          parts: [
            "Register without a card, browse projects and people, publish prepared projects, apply to openings, and collaborate in Alloy Hubs, Inbox, Kanban, and Workbench. Free includes 15 project applications per month (rolling over up to 2x), 5 GB of shared storage, 25 monthly Amity AI credits in Fast mode, 120 minutes of stored video and 3-hour live streams, 5 hours/month of verified Glint play, Package X-Ray inspection, 3D Business Card Studio, Resume Builder, live Presskits, Link-in-Bio, Glint browser game hosting and Game Jams, UX Testing, and core Foundry MCP tools. ",
            { label: "Compare Plans and Fees", to: "/pricing" }
          ]
        },
        {
          question: "What Happens to Uploads and Listings After a Downgrade?",
          parts: [
            "A lower plan starts when your current paid access ends. While you are over your storage limit, new uploads are blocked. ",
            { label: "My Files", to: "/workspace/files?retention=1" },
            " shows your usage, your new limit, and your 30-day deadline. Choose which files to keep, download or delete files, or upgrade storage. After the deadline, the oldest files you did not choose to keep are removed until you are within your limit. Files buyers need for completed sales and signed records are always kept. There is no paid-product listing cap, so published listings stay active and existing orders and buyer access stay available."
          ]
        },
        {
          question: "What Should I Check Before Paying?",
          parts: [
            "Review the total, renewal terms, deliverables, and cancellation or refund conditions before confirming. ",
            { label: "Compare Plans and Fees", to: "/pricing" },
            "."
          ]
        },
        {
          question: "Are Revenue Share and Future Employment Guaranteed?",
          parts: [
            "No. Inspect each arrangement's conditions, calculation basis, and duration. Revenue share, profit share, equity, deferred cash, portfolio credit, and a possible future job are distinct from guaranteed cash. Discuss those conditions before accepting."
          ]
        }
      ]
    },
    {
      id: "marketplace",
      title: "Marketplace",
      items: [
        {
          question: "How Do I Get a Product?",
          parts: [
            "Open ",
            { label: "Marketplace", to: "/marketplace" },
            ", review the deliverables, license, compatibility, updates, and refund policy, then add your selection to the cart. Each seller has a separate checkout. Free claims require an account and appear in ",
            { label: "Your Library", to: "/workspace/library" },
            "."
          ]
        },
        {
          question: "How Do I Publish a Product?",
          parts: [
            "Open ",
            { label: "My Store", to: "/workspace/store" },
            " and create a product draft. Your default storefront is created and published automatically on first publish. Free products only need a verified email, title, release file, and rights check. Paid products also require identity verification, the Foundry Creator Payout Agreement, and Stripe Connect payout setup via ",
            { label: "Commercial Onboarding", to: "/workspace/commercial-onboarding" },
            ". Every uploaded file passes Package X-Ray static inspection before download."
          ]
        },
        {
          question: "What Is Package X-Ray?",
          parts: [
            "Package X-Ray is Foundry's automated static inspection of Marketplace releases, Glint builds, Testing uploads, and guest ZIP uploads. Nothing is executed. Each file's card shows readable source or binaries, public hosts referenced, system touchpoints, and its SHA-256 checksum without exposing source code. It is a static summary, not a safety guarantee. ",
            { label: "How Package X-Ray works", to: "/help/foundry/package-xray" }
          ]
        },
        {
          question: "How Do Modular Plans and Selling Fees Work?",
          parts: [
            "Foundry uses one modular pricing system across Foundry, Alloy, Testing, Glint, and Foundry Live: a Free core plan, four individual Suites (Creator Suite, Alloy Suite, Live Suite, and Player Pass), and Foundry Complete. Every plan includes unlimited free and paid listings within your shared storage allowance; your plan determines the platform fee on paid sales and your storage and tool limits. ",
            { label: "Compare plans and fees", to: "/pricing" },
            "."
          ]
        },
        {
          question: "How Do Updates and Preorders Work?",
          parts: [
            "Your order keeps the license, update policy, and refund terms you bought under, and your Library always shows the latest included release. Preorders are not charged until the full product is ready, and you can cancel from your order page before you are charged. If a release is delayed, your original price and rights still apply, and a demo does not count as the finished product."
          ]
        },
        {
          question: "Where Do I Request Product Help or a Refund?",
          parts: [
            "Open the product or its order in ",
            { label: "Your Library", to: "/workspace/library" },
            ", then choose Product Support to contact the seller. If the seller does not reply within seven days, you can escalate the request to Foundry. Report fraud, safety, security, or rights issues directly to Foundry. For copyright or legal issues, email ",
            legalLink,
            "; for account or billing help, email ",
            supportLink,
            ". Refunds follow the product's refund policy and applicable consumer laws, and a refund is not finished while it is still pending with the payment provider."
          ]
        },
        {
          question: "Who Can Manage a Storefront?",
          parts: [
            "One member owns each storefront and receives Stripe payouts. Invited verified staff can manage products and customer support, while payment accounts, plans, billing, and refund approvals stay owner-only. Store owners can track co-creator shares and export bookkeeping ledgers with ",
            { label: "Co-Creator Revenue Splits", to: "/help/foundry/storefront-tools-and-analytics" },
            ", then pay partners directly."
          ]
        }
      ]
    },
    {
      id: "identity-agreements",
      title: "Identity and Agreements",
      items: [
        {
          question: "How Do Identity Verification and Signing Work?",
          parts: [
            "Open ",
            { label: "Security", to: "/workspace/security" },
            " or ",
            { label: "Commercial Onboarding", to: "/workspace/commercial-onboarding" },
            " to verify your identity with a government ID. Review the privacy disclosure before submitting your ID, liveness, and face match. Review the applicable agreement (Commercial Access Agreement for paid project work, or Foundry Creator Payout Agreement for paid selling and payouts) and select the consent checkbox to sign. Verification alone never signs an agreement. Download your signed copies anytime from ",
            { label: "Privacy & agreements", to: "/workspace/privacy" },
            "."
          ]
        }
      ]
    },
    {
      id: "privacy",
      title: "Privacy, Reports, and Support",
      items: [
        {
          question: "How Do I Change Visibility or Notifications?",
          parts: [
            "Use ",
            { label: "Privacy & agreements", to: "/workspace/privacy" },
            " for profile visibility and blocked people, ",
            { label: "Profile & Resume", to: "/workspace/profile?tab=availability" },
            " for availability, and ",
            { label: "Notification Preferences", to: "/workspace/notifications/preferences" },
            " for in-app and email alerts. Who can see an attachment, application, or conversation also depends on the project or message it belongs to."
          ]
        },
        {
          question: "How Do I Report or Block Someone?",
          parts: [
            "Use Report on the relevant project, profile, post, listing, or game. Describe the concern and include its context. Block is available on a person's profile and can be undone under ",
            { label: "Privacy & agreements", to: "/workspace/privacy" },
            ". A moderator reviews every report. See the ",
            { label: "Community Guidelines", to: "/guidelines" },
            "."
          ]
        },
        {
          question: "How Do I Request Account Closure or My Data?",
          parts: [
            "Download a copy of your account data anytime from Data Export in ",
            { label: "Account & sign-in", to: "/workspace/account" },
            ", and schedule account deletion from Danger Zone on the same page. If your account is suspended or you need manual data correction or legal assistance, email ",
            supportLink,
            " or ",
            legalLink,
            " with your account email and handle. See the ",
            { label: "Privacy Policy", to: "/privacy#retention" },
            " for retention and shared records."
          ]
        },
        {
          question: "How Do I Contact Support?",
          parts: [
            "Email ",
            supportLink,
            ". Include the relevant page, what you were trying to do, and any visible error. Never include passwords, recovery tokens, payment credentials, or unnecessary identity documents."
          ]
        }
      ]
    }
  ];
}

export function helpFaqPlainText(
  supportEmail = "support@joinfoundry.xyz",
  legalEmail = "legal@joinfoundry.xyz"
): { question: string; answer: string }[] {
  return buildHelpFaq(supportEmail, legalEmail).flatMap(group =>
    group.items.map(item => ({
      question: item.question,
      answer: item.parts
        .map(part => (typeof part === "string" ? part : part.label))
        .join("")
        .replace(/\s+/g, " ")
        .trim()
    }))
  );
}

export function helpFaqMarkdown(
  supportEmail = "support@joinfoundry.xyz",
  legalEmail = "legal@joinfoundry.xyz"
): string {
  const groups = buildHelpFaq(supportEmail, legalEmail);
  return [
    "## Common Questions",
    ...groups.map(group =>
      [
        `### ${group.title}`,
        ...group.items.map(item => {
          const body = item.parts
            .map(part => {
              if (typeof part === "string") return part;
              if ("to" in part) return `[${part.label}](${CANONICAL_ORIGIN}${part.to})`;
              return `[${part.label}](${part.mailto})`;
            })
            .join("")
            .trim();
          return `#### ${item.question}\n\n${body}`;
        })
      ].join("\n\n")
    )
  ].join("\n\n");
}
