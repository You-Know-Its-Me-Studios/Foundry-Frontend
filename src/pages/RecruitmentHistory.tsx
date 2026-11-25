import { PageFrame } from "../components/PageFrame";
import "./foundry-details.css";
import { Link } from "../components/ApplicationNavigation";
import { useApp, usePerson } from "../app/state";
import { Empty, Unavailable } from "../components/ui";

export function RecruitmentHistory({ projectId, roleId }: { projectId?: string; roleId?: string }) {
  const { data } = useApp(),
    person = usePerson();
  const application = data.applications.find(
    record =>
      record.projectId === projectId &&
      (!roleId || record.roleId === roleId) &&
      record.applicantId === person?.id &&
      !["withdrawn", "declined"].includes(record.status)
  );
  const offer = data.offers.find(
    record =>
      record.projectId === projectId &&
      (!roleId || record.roleId === roleId) &&
      record.recipientId === person?.id &&
      ["pending", "changes requested", "accepted"].includes(record.status)
  );
  const invitation = data.invitations.find(
    record =>
      record.projectId === projectId &&
      (!roleId || record.roleId === roleId) &&
      record.recipientId === person?.id &&
      ["pending", "conversation"].includes(record.status)
  );
  const action = application
    ? { label: "View Your Application", href: `/workspace/applications/${application.id}` }
    : offer
      ? { label: "View Your Offer", href: `/workspace/offers/${offer.id}` }
      : invitation
        ? { label: "View Your Invitation", href: `/workspace/invitations/${invitation.id}` }
        : undefined;
  if (!action) return <Unavailable label={roleId ? "Role" : "Project"} />;
  return (
    <PageFrame>
      <Empty
        title="Recruitment Unavailable"
        body="This project or role is no longer publicly recruiting. Your existing recruitment record remains available."
        action={
          <Link className="button" to={action.href}>
            {action.label}
          </Link>
        }
      />
    </PageFrame>
  );
}
