import { Link } from "../components/ApplicationNavigation";
import { useExpansion } from "../app/expansion";
import { marketplaceServices } from "../services/marketplace";
import { PageHead, DateLabel } from "../components/ui";
import { renderLinkedText } from "../components/ui/linked-text";
import { DataState } from "../components/ExpansionUI";
export function SellerAgreement() {
  const state = useExpansion("policy:marketplace-seller:current", () =>
    marketplaceServices.sellerAgreement()
  );
  const data = state.data;
  return (
    <div className="container narrow section prose-page">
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
            <p>
              <a className="text-link" href={marketplaceServices.agreementUrl()}>
                Download Agreement
              </a>
              {" · "}
              <Link
                className="text-link"
                to="/terms"
                target="_blank"
                rel="noopener noreferrer"
              >
                Terms of Service
              </Link>
            </p>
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
    </div>
  );
}
