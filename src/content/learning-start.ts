export const paths = {
  join: {
    title: "Join Your First Project",
    intro: "Choose work you can evaluate and a contribution you can realistically complete.",
    steps: [
      [
        "Start with the Work",
        "Check the linked work before applying. Look for a working UI, playable build, finished assets, or detailed design docs, and compare what exists with the next milestone."
      ],
      [
        "Check the Opening",
        "Read responsibilities, weekly hours, duration, compensation and review arrangements. Separate guaranteed cash from conditional payments, revenue share and equity. Ask about required tools and who covers their costs."
      ],
      [
        "Present Relevant Evidence",
        "Add a work sample that shows your own contribution. Explain the problem, your decisions, what AI handled and how you checked the result. An unfinished but useful technical example can be more relevant than an unrelated polished release."
      ],
      [
        "Apply and Discuss",
        "Apply to a suitable opening with your availability and a specific example. The owner can discuss the work and send an offer. Review the actual terms before accepting; an invitation alone does not join you to a team."
      ]
    ],
    action: "Find a Project",
    to: "/projects"
  },
  project: {
    title: "Prepare a Project for Collaborators",
    intro:
      "A private draft gives you a place to organize the work before asking someone to contribute.",
    steps: [
      [
        "Save a Private Draft",
        "Start with a name. Describe what you are making, who it serves and what already exists as you develop the draft."
      ],
      [
        "Show Early Work",
        "Link a prototype, walkthrough, working UI, asset pack, or technical design doc, and explain what it shows. A cover image or pitch alone is not enough to start recruiting."
      ],
      [
        "Define a First Contribution",
        "Choose a deliverable with a clear finish: for example, keyboard navigation for an existing inventory screen and a short usability check. Set expected hours, duration and who reviews it."
      ],
      [
        "State the Terms",
        "Choose the actual compensation arrangement and disclose conditions. Address ownership, credit, portfolio use, access and departure. Preview the project and complete its recruitment checklist before publishing."
      ]
    ],
    action: "Start a Private Draft",
    to: "/projects/new"
  },
  work: {
    title: "Present Work Someone Can Evaluate",
    intro: "Your profile can show useful evidence before you have a long employment history.",
    steps: [
      [
        "Choose One Relevant Sample",
        "Use a code sample, playable build, design study, art breakdown or demonstration. Describe the purpose and the part you completed."
      ],
      [
        "Explain Your Decisions",
        "Name the constraints, your approach and a trade-off or correction. For AI-assisted work, separate generated output from your decisions and verification."
      ],
      [
        "Distinguish Samples from Releases",
        "A case study walks through one contribution, while a shipped release lists a launched project and your role on it. Under Tools & Tech, describe how you use each tool and link samples that back it up."
      ],
      [
        "Preview Before Sharing",
        "Pick your profile visibility and preview it before listing yourself in People. Work samples live on your profile for free, and you can also publish selected samples as a standalone portfolio page."
      ]
    ],
    action: "Add a Work Sample",
    to: "/workspace/settings?tab=portfolio"
  }
};

/** A starting guide as markdown, for agents (/learning/start/<guide>.md) and llms-full.txt. */
export const startingGuideMarkdown = (guide: { title: string; intro: string; steps: string[][] }) =>
  `# ${guide.title}\n\n${guide.intro}\n\n${guide.steps.map(([heading, body]) => `## ${heading}\n\n${body}`).join("\n\n")}\n`;
