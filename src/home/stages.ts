export const stages = [
  {
    id: "idea",
    label: "Idea",
    height: 0.79,
    title: "A Brief With a Clear Outcome",
    detail: "A ten-minute co-op mystery set inside an abandoned radio station.",
    note: "The Outcome: One Complete, Playable Scene.",
  },
  {
    id: "team",
    label: "Team",
    height: 0.55,
    title: "The Right Skill, at the Right Moment",
    detail: "Open Role: Sound Designer",
    note: "Field Recording · Interactive Audio · Environmental Storytelling",
  },
  {
    id: "create",
    label: "Create",
    height: 0.31,
    title: "Feedback Becomes the Next Iteration",
    detail: "Workbench: Radio Room Ambience · Iteration 2",
    note: "“Keep the dial clicks clear.” The next iteration separates the dial layer from the room tone.",
  },
  {
    id: "share",
    label: "Share",
    height: 0.095,
    title: "A Finished Piece, Ready to Show",
    detail: "Night Signal · Playable Scene",
    note: "A project presentation with the final work, creative process and credits.",
  },
] as const;
export type StageIndex = 0 | 1 | 2 | 3;
