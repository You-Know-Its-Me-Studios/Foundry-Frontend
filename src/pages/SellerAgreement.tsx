import { Link } from "../components/ApplicationNavigation";
import { useExpansion } from "../app/expansion";
import { marketplaceServices } from "../services/marketplace";
import { PageHead, DateLabel } from "../components/ui";
import { DataState } from "../components/ExpansionUI";
export function SellerAgreement() {
  const state = useExpansion("seller-agreement-document", () =>
    marketplaceServices.configuration(),
  );
  const data = state.data;
  return (
    <div className="container narrow section prose-page">
      <PageHead title="Foundry Marketplace Seller Agreement" />
      <DataState
        loading={state.loading} hasData={state.data !== undefined}
        error={state.error}
        retry={state.refresh}
      >
        {data && (
          <>
            <p className="policy-version">
              Version {data.agreement.version} · Effective{" "}
              <DateLabel value={data.agreement.effectiveAt} />
            </p>
            <p>
              <a
                className="text-link"
                href={marketplaceServices.agreementUrl()}
              >
                Download Agreement
              </a>
              {" · "}
              <Link className="text-link" to="/terms">
                Terms of Service
              </Link>
            </p>
            <div className="prose-sections">
              {data.agreement.sections.map((s) => (
                <section key={s.title}>
                  <div>
                    <h2>{s.title}</h2>
                    <p>{s.text}</p>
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
