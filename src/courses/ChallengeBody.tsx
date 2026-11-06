import { ChallengeReviews } from "../work/LearningProgress";
import { FileText } from "@phosphor-icons/react";
import { Link } from "react-router-dom";
import { expansionServices } from "../app/expansion";
import { usePerson, type useTask } from "../app/state";
import type { LearningChallenge } from "../domain/expansion";
import { PurchaseButton, recordPath } from "../components/ExpansionUI";
import { FoundryRichText } from "../components/FoundryRichText";

export function ChallengeBody({ challenge, task }: { challenge: LearningChallenge; task: ReturnType<typeof useTask> }) {
  const person = usePerson();
  if (!challenge.accessGranted) return null;
  return <><section className="learning-resource-files"><h2>Challenge Materials</h2>{challenge.files.length ? <ul>{challenge.files.map(file => <li key={file.id}><FileText size={19} aria-hidden="true" /><div><strong>{file.name || `Version ${file.version}`}</strong>{file.notes && <FoundryRichText text={file.notes} />}</div><button type="button" className="button subtle" disabled={task.pending} onClick={() => void task.run(async () => { const result = await expansionServices.community.download("sessions", challenge.id, file.id); window.open(result.url, "_blank", "noopener,noreferrer"); })}>Download</button></li>)}</ul> : <p>No files have been added.</p>}</section><section className="work-form"><h2>Make something with these materials</h2><p>Save a private work version, document your checks, and revise it. Sharing your work or requesting author feedback is optional. Materials access does not promise assessment or a qualification.</p><Link className="button" to={`/share?challenge=${challenge.id}`}>Start a private learning output</Link></section>{person?.id === challenge.ownerId && <ChallengeReviews challengeId={challenge.id} />}</>;
}
export function ChallengeAccess({ challenge }: { challenge: LearningChallenge }) {
  const person = usePerson();
  return <div className="content-stack">{challenge.accessGranted ? <p role="status">{challenge.access === "free" ? "Free access to the challenge materials." : "You have access to the challenge materials."}</p> : challenge.access === "paid" ? <><p>Buy once to access the challenge materials.</p><PurchaseButton kind="challenge" targetId={challenge.id} title="Review Challenge Purchase" /></> : !person ? <Link className="button" to={`/sign-in?next=${encodeURIComponent(recordPath("sessions", challenge.id))}`}>Sign In to Access</Link> : <p>Challenge materials are currently unavailable.</p>}</div>;
}
