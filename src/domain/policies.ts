export interface PolicySection {
  id: string;
  title: string;
  paragraphs: string[];
}
export interface PolicyDocument {
  kind: "terms" | "privacy";
  title: string;
  version: string;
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
}
