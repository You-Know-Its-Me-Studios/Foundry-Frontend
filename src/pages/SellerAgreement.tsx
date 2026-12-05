import { DownloadSimple } from "@/components/icons";
import { Link } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { useExpansion } from "../app/expansion";
import { marketplaceServices } from "../services/marketplace";
import { PageHead, DateLabel } from "../components/ui";
import { renderLinkedText } from "../components/ui/linked-text";
import { DataState } from "../components/ExpansionUI";
import "./foundry-information.css";
export function SellerAgreement() {
  const state = useExpansion("policy:marketplace-seller:current", () =>
    marketplaceServices.sellerAgreement()
  );
  const data = state.data;
  return (
    <PageFrame className="prose-page seller-agreement-page">
      <PageHead title="Foundry Marketplace Seller Agreement" />
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={state.refresh}
      >
        {data && (
          <>
            <p className="policy-version">
              Version {data.version} · Effective{" "}
              <DateLabel value={data.effectiveAt} />
            </p>
            <div className="seller-agreement-actions">
              <a className="button subtle small" href={marketplaceServices.agreementUrl()}>
                <DownloadSimple size={18} aria-hidden="true" />
                Download Agreement
              </a>
              <Link
                className="text-link"
                to="/terms"
                target="_blank"
                rel="noopener noreferrer"
              >
                Terms of Service
              </Link>
            </div>
            <hr className="seller-agreement-rule" />
            <div className="prose-sections">
              {data.sections.map(s => (
                <section key={s.title}>
                  <div>
                    <h2>{s.title}</h2>
                    <p>{renderLinkedText(s.text)}</p>
                  </div>
                </section>
              ))}
            </div>
          </>
        )}
      </DataState>
    </PageFrame>
  );
}
