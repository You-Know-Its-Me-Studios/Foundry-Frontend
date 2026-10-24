/** Explicit sample artwork, consumed by seed construction and conservative migrations only. */
export const SOFTWARE_ARTWORK: Record<string, { cover: string; alt: string }> =
  {
    patchwork: {
      cover: "/media/products/patchwork-component-inspector.webp",
      alt: "Patchwork component browser showing button variants, focus states, input validation and an accessibility inspector",
    },
    fieldnotes: {
      cover: "/media/products/fieldnotes-observation-notebook.webp",
      alt: "Fieldnotes observation notebook with reedbed notes, attached photographs, location map and offline capture status",
    },
    "quiet-hours": {
      cover: "/media/products/quiet-hours-handover-timeline.webp",
      alt: "Quiet Hours working-hours timeline with team availability, handover updates and outstanding decisions",
    },
    waypoint: {
      cover: "/media/products/waypoint-model-evaluation.webp",
      alt: "Waypoint local model evaluation with rubric comparison charts, latency measurements, test results and human review",
    },
    threadline: {
      cover: "/media/products/threadline-research-synthesis.webp",
      alt: "Threadline research sources linked to synthesis notes and a decision document",
    },
    relay: {
      cover: "/media/products/relay-workflow-inspector.webp",
      alt: "Relay agent workflow graph with a failed evaluation, JSON run inspector and retry action",
    },
  };
