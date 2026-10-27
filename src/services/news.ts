import { API_ROOT } from "./api";
import type { NewsArticle, NewsPage, NewsTopic } from "../domain/news";
async function publicNews<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_ROOT}/news${path}`, {
      credentials: "omit",
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new Error("News could not load. Please retry.");
  }
  if (!response.ok) throw new Error("News could not load. Please retry.");
  return response.json();
}
// News is public editorial content, shared by the live and demo sites.
// It never reads or writes demo members, commerce or authentication state.
export const newsService = {
  home: () => publicNews<{ items: NewsArticle[] }>("/home"),
  list(topics: NewsTopic[], page: number) {
    const params = new URLSearchParams({ page: String(page) });
    topics.forEach((topic) => params.append("topic", topic));
    return publicNews<NewsPage>(`?${params}`);
  },
};
