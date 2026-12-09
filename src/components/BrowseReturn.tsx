import { useLocation, type LinkProps } from "react-router-dom";
import { Link } from "./ApplicationNavigation";
import { browseLocation, browseReturn } from "../domain/browse-return";
import { ArrowLeft } from "@/components/icons";
import "./BrowseReturn.css";

/** Router state records this navigation's origin, without adding a browsing history store. */
export function BrowseLink({ state, ...props }: LinkProps) {
  const origin = browseLocation(useLocation());
  return <Link {...props} state={origin ? { ...state, browseLocation: origin } : state} />;
}

export function BrowseReturn({
  paths,
  fallback,
  label,
  className = "back-link"
}: {
  paths: readonly string[];
  fallback: string;
  label: string;
  className?: string;
}) {
  const location = useLocation();
  const origin = browseReturn(browseLocation(location), paths);
  // Returning reverses the shared-element transition that opened this page.
  return (
    <Link className={className} to={origin || fallback} viewTransition>
      {className === "back-link" && <ArrowLeft size={16} />}
      {origin ? "Return to Results" : label}
    </Link>
  );
}
