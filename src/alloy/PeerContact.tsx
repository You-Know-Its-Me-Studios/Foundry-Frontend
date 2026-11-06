import { useState } from "react";
import { request } from "../services/api";
import { useResource } from "./state";
import { ErrorNotice } from "./ui";

type Cost = { cost: number; remaining: number; unlimited?: boolean; peerContactsFree?: boolean };
export function usePeerContactCost(ids: string[]) {
  const people = [...new Set(ids)].sort(), key = people.join(":");
  const quote = useResource(async signal => {
    const quotes: Cost[] = [];
    for (const id of people) quotes.push(await request<Cost>(`/commerce/introduction/${encodeURIComponent(id)}?purpose=peer`, "GET", undefined, { signal }));
    return { maximum: quotes.reduce((sum, quote) => sum + quote.cost, 0), remaining: Math.min(...quotes.filter(quote => !quote.unlimited).map(quote => quote.remaining)), free: quotes.every(quote => quote.peerContactsFree) };
  }, `alloy:peer-contact-cost:${key}`, { enabled: !!people.length });
  return { ...quote, ready: !!people.length && !!quote.data && !quote.loading && !quote.error && quote.data.maximum <= quote.data.remaining };
}
export function PeerContactCost({ quote }: { quote: ReturnType<typeof usePeerContactCost> }) {
  if (quote.error) return <ErrorNotice error={quote.error} retry={() => void quote.refresh()} />;
  if (quote.loading || !quote.data) return <p role="status">Checking contact cost…</p>;
  return <div className="alloy-callout"><p>{quote.data.maximum ? `Maximum charge: ${quote.data.maximum} introduction ${quote.data.maximum === 1 ? "credit" : "credits"}. Charged when the conversation or invitation is created.` : quote.data.free ? "No introduction charge for this peer conversation." : "No introduction charge for these contacts."}</p>{Number.isFinite(quote.data.remaining) && <p>{quote.data.remaining} introduction credits available.</p>}{quote.data.maximum > quote.data.remaining && <p>Your balance does not cover this request. Choose fewer recipients or review Billing.</p>}<p>A message request still needs consent. You can leave contextual feedback on public work without using introduction credits.</p></div>;
}
export function PeerInviteButton({ personId, pending, invite }: { personId: string; pending: boolean; invite: (maximum: number) => void }) {
  const [open, setOpen] = useState(false), quote = usePeerContactCost(open ? [personId] : []);
  return <div>{!open ? <button type="button" className="alloy-secondary" disabled={pending} onClick={() => setOpen(true)}>Review invitation</button> : <><PeerContactCost quote={quote} /><button type="button" className="alloy-secondary" disabled={pending || !quote.ready} onClick={() => invite(quote.data!.maximum)}>Invite to conversation</button><button type="button" disabled={pending} onClick={() => setOpen(false)}>Cancel</button></>}</div>;
}
