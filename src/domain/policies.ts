export interface PolicySection {
  id: string;
  title: string;
  paragraphs: string[];
}
export interface PolicyDocument {
  kind: PolicyKind;
  title: string;
  version: string;
  publicVersion?: string;
  effectiveAt: string;
  operator: {
    name: string;
    location: string;
    contact: string;
    minimumAge: number;
  };
  sections: PolicySection[];
}
export interface PublishedPolicy extends PolicyDocument {
  id: string;
  digest: string;
  status: "published";
  url: string;
  /** Display-only contact correction; digest still identifies the archived source. */
  contactDisplayCorrected?: boolean;
  sourceDigest?: string;
}
export type PolicyKind = "terms" | "privacy" | "guidelines" | "commercial-access";
export const COMMERCIAL_ACCESS_TITLE = "Foundry Commercial Access Agreement";
export const POLICY_TITLES: Record<PolicyKind, string> = {
  terms: "Terms of Service",
  privacy: "Privacy Policy",
  guidelines: "Community Guidelines",
  "commercial-access": COMMERCIAL_ACCESS_TITLE
};
export const policyDate = (value: string) =>
  new Date(value).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC"
  });
