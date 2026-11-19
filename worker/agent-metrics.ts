import type { AgentIdentity } from "./agent-identity";

export type AgentDelivery = {
  identity: AgentIdentity;
  representation: "agent" | "standard";
  path: string;
  status?: number;
  bytes?: number;
  durationMs: number;
};

/** One structured, anonymous log line per AI agent request: which agent, whether its address
 * was verified, which page and what was delivered. No address or User-Agent string is kept.
 * Read them with `wrangler tail foundry-frontend --format json` or in the dashboard's real-time
 * logs; nothing is stored, so this adds no cost. */
export function recordAgentRequest(delivery: AgentDelivery) {
  const { identity } = delivery;
  console.log(
    JSON.stringify({
      event: "agent-request",
      agent: identity.agent.name,
      operator: identity.agent.operator,
      purpose: identity.agent.purpose,
      verified: identity.verified,
      ...(identity.verified ? {} : { reason: identity.reason }),
      representation: delivery.representation,
      path: delivery.path,
      ...(delivery.status === undefined ? {} : { status: delivery.status }),
      ...(delivery.bytes === undefined ? {} : { bytes: delivery.bytes }),
      durationMs: delivery.durationMs
    })
  );
}
