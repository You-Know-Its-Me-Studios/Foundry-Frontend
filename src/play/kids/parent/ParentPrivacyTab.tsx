import { BookOpen, DownloadSimple, ShieldCheck, Trash } from "@/components/icons";
import type { KidProfileSummary, ParentStatusResponse } from "../api";
import { KidAvatarBadge } from "../KidsIcons";
import "../kids.css";

export function ParentPrivacyTab({
  status,
  onExportKid,
  onRequestDeleteKid,
}: {
  status: ParentStatusResponse;
  onExportKid: (kid: KidProfileSummary) => Promise<void>;
  onRequestDeleteKid: (kid: KidProfileSummary) => void;
}) {
  return (
    <div className="kids-stack">
      <section className="kids-card kids-panel">
        <p className="kids-eyebrow">Our Commitments</p>
        <h2>The Glint Kids Promise</h2>
        <div className="kids-oath-list">
          {status.oath.map(item => (
            <div className="kids-oath-item" key={item.number}>
              <div>
                <span className="kids-oath-num">{item.number}</span>
                <strong>{item.title}</strong>
              </div>
              <p className="kids-meta">{item.summary}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="kids-card kids-panel">
        <div className="kids-row">
          <BookOpen size={24} className="kids-accent-icon" />
          <h2>{status.retention.title}</h2>
        </div>
        <p>{status.retention.zeroPiiGuarantee}</p>
        <p>{status.retention.firstPartyOnly}</p>
        <p>{status.retention.edgeSensorGuarantee}</p>
        <p>
          <strong>Retention Schedule:</strong> {status.retention.retentionSchedule}
        </p>
        {status.vpc && (
          <div className="kids-row">
            <span className="kids-pill">
              <ShieldCheck size={16} /> Parental Consent Verified ({status.vpc.method.replace(/_/g, " ")}) · Policy v
              {status.vpc.coppaNoticeVersion}
            </span>
          </div>
        )}
        {status.kids.length > 0 && (
          <div className="kids-stack" style={{ gap: 10 }}>
            <strong>Per-Child Privacy &amp; Data Controls</strong>
            {status.kids.map(k => (
              <div className="kids-card-soft kids-row-between" key={k.id}>
                <div className="kids-row">
                  <KidAvatarBadge avatarId={k.avatarId} size={36} />
                  <strong>{k.nickname}</strong>
                </div>
                <div className="kids-row">
                  <button type="button" className="kids-btn kids-btn-sm" onClick={() => void onExportKid(k)}>
                    <DownloadSimple size={16} /> Download Child Data
                  </button>
                  <button type="button" className="kids-btn kids-btn-danger kids-btn-sm" onClick={() => onRequestDeleteKid(k)}>
                    <Trash size={16} /> Download &amp; Permanently Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
