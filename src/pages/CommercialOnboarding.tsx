import { useLocation, useNavigate } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { SellingRequirements, type SellingScope } from "../components/SellingRequirements";

/** Explicit capability selection keeps seller-only and commercial-only agreements separate. */
export function CommercialOnboardingPage() {
  const location = useLocation(), navigate = useNavigate();
  const query = new URLSearchParams(location.search), requested = new Set((query.get("capabilities") || "").split(","));
  const commercial = requested.has("commercial");
  const scope: SellingScope | undefined = requested.has("marketplace") ? "marketplace" : requested.has("learning") ? "learning" : undefined;
  const destination = query.get("returnTo") || "/workspace";
  const returnTo = destination.startsWith("/") && !destination.startsWith("//") && !/[\\\r\n]/.test(destination) && !destination.startsWith("/workspace/commercial-onboarding") ? destination : "/workspace";
  if (!commercial && !scope) return (
    <div className="container narrow section form-stack">
      <h1>Commercial Onboarding</h1>
      <p>Choose the capability you want. Free collaboration and genuinely free product publishing do not require this setup.</p>
      <Link className="button" to="?capabilities=commercial">Commercial Access</Link>
      <Link className="button" to="?capabilities=marketplace">Paid Marketplace Selling</Link>
      <Link className="button" to="?capabilities=commercial,marketplace">Commercial Access and Paid Selling</Link>
    </div>
  );
  return <SellingRequirements scope={scope} commercial={commercial} close={() => navigate(returnTo)} resume={async () => { navigate(returnTo); }} />;
}
