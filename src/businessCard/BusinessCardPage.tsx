import { useParams } from "react-router-dom";
import { ArrowRight } from "@/components/icons";
import { Link } from "../components/ApplicationNavigation";
import { useExpansion } from "../app/expansion";
import { DataState } from "../components/ExpansionUI";
import type { ServiceError } from "../domain/models";
import { businessCardContact, businessCardLogo, businessCardPhoto, businessCards } from "../services/businessCard";
import { BusinessCardView } from "./BusinessCardView";
import styles from "./BusinessCardPage.module.css";

/** The page a business card's link or QR code opens. No account is needed. */
export function BusinessCardPage() {
  const token = useParams().token ?? "";
  const state = useExpansion(`business-card:shared:${token}`, () => businessCards.shared(token));
  // Most recipients have no account, so a retired or mistyped link explains itself instead of
  // offering account navigation.
  if ((state.error as ServiceError | undefined)?.code === "NOT_FOUND")
    return (
      <div className={styles.cardPage}>
        <section className={styles.gone}>
          <h1>Business Card Unavailable</h1>
          <p>This link no longer opens a business card. Ask the person who shared it for a current link.</p>
          <Link className="button" to="/">
            Visit Foundry
          </Link>
        </section>
      </div>
    );
  return (
    <div className={styles.cardPage}>
      <DataState loading={state.loading} error={state.error} hasData={!!state.data} retry={() => void state.refresh()} variant="page" errorHeadingLevel={1} loadingLabel="Opening business card…">
        {state.data && (
          <BusinessCardView
            card={state.data}
            photoUrl={state.data.photo ? businessCardPhoto(token) : undefined}
            logoUrl={state.data.logo ? businessCardLogo(token) : undefined}
            contactUrl={businessCardContact(token)}
          />
        )}
      </DataState>
      <footer className={styles.viralFooter}>
        <Link className={styles.viralPill} to="/try/business-card">
          <span>Make your free 3D digital business card on Foundry</span>
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </footer>
    </div>
  );
}
