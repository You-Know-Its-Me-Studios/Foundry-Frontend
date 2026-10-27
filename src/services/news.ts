import { API_ROOT, fetchJsonWithRecovery } from "./connection";
import type { NewsArticle, NewsPage, NewsTopic } from "../domain/news";
async function publicNews<T>(path: string, signal?: AbortSignal): Promise<T> {
  const { response, data } = await fetchJsonWithRecovery<T>(
    `${API_ROOT}/news${path}`,
    {
      credentials: "omit",
      cache: "no-store",
    },
    { signal },
  );
  if (!response.ok) throw new Error("News could not load. Please retry.");
  return data;
}
// News is public editorial content, shared by the live and demo sites.
// It never reads or writes demo members, commerce or authentication state.
export const newsService = {
  home: (signal?: AbortSignal) =>
    publicNews<{ items: NewsArticle[] }>("/home", signal),
  list(topics: NewsTopic[], page: number, signal?: AbortSignal) {
    const params = new URLSearchParams({ page: String(page) });
    topics.forEach((topic) => params.append("topic", topic));
    return publicNews<NewsPage>(`?${params}`, signal);
  },
};
