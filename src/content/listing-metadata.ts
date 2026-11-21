/** Search titles and descriptions for the public listing pages. Backend
 * src/discovery/service.ts serves the same text for the server-rendered page. */
export const listingMetadata: Record<string, { title: string; description: string }> = {
  "/projects": {
    title: "Game & Software Projects Looking for Team Members",
    description:
      "Browse indie game and software projects recruiting now. Filter by role, stage, weekly hours and pay: cash, revenue share, equity or unpaid."
  },
  "/people": {
    title: "Find Game Dev & Software Collaborators",
    description:
      "Find programmers, artists, designers and AI builders open to new projects. Filter by skill, availability, weekly hours and how they want to work."
  },
  "/marketplace": {
    title: "Indie Game Assets, Tools & Templates Marketplace",
    description:
      "Small games, game assets, plugins, templates, code components and AI workflows from independent creators. Free, fixed price or pay what you want."
  },
  "/learning/courses": {
    title: "Game Dev & Software Development Courses",
    description:
      "Self-paced courses on making games and software, from first prototype to release. Practical projects, free and paid, including Hive-Coding with a team."
  },
  "/learning/resources": {
    title: "Game Dev & Coding Starter Kits, Templates & Guides",
    description:
      "Starter kits, templates, guides, examples and cheat sheets for building games and software. Use them in your own projects."
  },
  "/learning/sessions": {
    title: "Live Game Dev & Coding Workshops",
    description:
      "Join live online workshops, demonstrations and troubleshooting sessions hosted by Foundry members. See dates, hosts and what to bring."
  },
  "/learning/challenges": {
    title: "Coding & Game Dev Practice Challenges",
    description:
      "Self-paced practice challenges for game and software developers. Fix, harden and ship real code on your own schedule. No deadlines."
  },
  "/crews": {
    title: "Hubs: Indie Game & Software Dev Teams",
    description:
      "Hubs are public groups run by project owners and small studios. See who they are, what they're building and how to get involved."
  }
};
export const LISTING_PATHS = Object.keys(listingMetadata);
