import { AccountPage } from "../app/AccountLayout";
import { AccountAgreements } from "../components/AccountAgreements";
import { Link } from "../components/ApplicationNavigation";
export function Agreements() {
  return <AccountPage title="Agreements" body="Review platform agreements and find the terms attached to your marketplace and project activity.">
    <AccountAgreements />
    <section className="account-form-section"><h2>Marketplace Seller Agreements</h2><p>Seller requirements and signed seller copies are managed with your storefront.</p><div className="actions"><Link className="text-link" to="/marketplace/seller-agreement">Read the Seller Agreement</Link><Link className="text-link" to="/workspace/storefront">Open Storefront Agreements</Link></div></section>
    <section className="account-form-section"><h2>Project Terms</h2><p>Review accepted offers and collaboration terms with the relevant project in Recruitment.</p><Link className="text-link" to="/workspace/recruitment">Open Recruitment</Link></section>
  </AccountPage>;
}
