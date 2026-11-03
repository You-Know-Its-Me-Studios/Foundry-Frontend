export const NEWS_TOPICS = [
  ["game-development", "Game Development"],
  ["software-development", "Software Development"],
] as const;
export type NewsTopic = (typeof NEWS_TOPICS)[number][0];
export interface NewsArticle {
  id: string;
  sourceId: string;
  publisher: string;
  title: string;
  url: string;
  publishedAt: string;
  topics: NewsTopic[];
  excerpt?: string;
  author?: string;
  license?: {
    label: string;
    url: string;
    attribution: string;
    attributionUrl: string;
    notice?: string;
    modified: boolean;
  };
  image?: {
    url: string;
    alt: string;
    credit: string;
    licenseUrl: string;
    width?: number;
    height?: number;
  };
}
export interface NewsPage {
  items: NewsArticle[];
  total: number;
  page: number;
  pageSize: number;
}
export function newsQuery(params: URLSearchParams) {
  const requested = params.getAll("topic");
  return {
    invalidTopic: requested.some(
      (value) => !NEWS_TOPICS.some(([topic]) => topic === value),
    ),
    topics: NEWS_TOPICS.map(([value]) => value).filter((value) =>
      requested.includes(value),
    ),
    page: Math.max(
      1,
      Math.min(10000, Number.parseInt(params.get("page") || "1", 10) || 1),
    ),
  };
}
