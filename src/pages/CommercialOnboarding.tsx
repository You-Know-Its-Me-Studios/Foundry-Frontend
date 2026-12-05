import { useLocation, useNavigate } from "react-router-dom";
import { ArrowRight } from "@/components/icons";
import { Link } from "../components/ApplicationNavigation";
import { SellingRequirements, type SellingScope } from "../components/SellingRequirements";
import { PageHead } from "../components/ui/core";
import "./foundry-settings.css";

/** Explicit capability selection keeps seller-only and commercial-only agreements separate. */
export function CommercialOnboardingPage() {
  const location = useLocation(), navigate = useNavigate();
  const query = new URLSearchParams(location.search), requested = new Set((query.get("capabilities") || "").split(","));
  const commercial = requested.has("commercial");
  const scope: SellingScope | undefined = requested.has("marketplace") ? "marketplace" : requested.has("learning") ? "learning" : undefined;
  const destination = query.get("returnTo") || "/workspace";
  const returnTo = destination.startsWith("/") && !destination.startsWith("//") && !/[\\\r\n]/.test(destination) && !destination.startsWith("/workspace/commercial-onboarding") ? destination : "/workspace";
  if (!commercial && !scope) return (
    <section className="commercial-onboarding">
      <PageHead
        variant="operational"
        title="Commercial Onboarding"
        body="Choose what you want to set up. Free collaboration and free products don't need this."
      />
      <div className="commercial-onboarding-choices">
        <Link className="button subtle" to="?capabilities=commercial">Commercial Access <ArrowRight size={18} /></Link>
        <Link className="button subtle" to="?capabilities=marketplace">Paid Marketplace Selling <ArrowRight size={18} /></Link>
        <Link className="button subtle" to="?capabilities=commercial,marketplace">Commercial Access and Paid Selling <ArrowRight size={18} /></Link>
      </div>
    </section>
  );
  return <SellingRequirements scope={scope} commercial={commercial} close={() => navigate(returnTo)} resume={async () => { navigate(returnTo); }} />;
}
