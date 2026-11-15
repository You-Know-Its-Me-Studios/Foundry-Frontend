import { API_ROOT, fetchJsonWithRecovery } from "./connection";
import type { NewsPage, NewsTopic } from "../domain/news";
async function publicNews<T>(path: string, signal?: AbortSignal): Promise<T> {
  const { response, data } = await fetchJsonWithRecovery<T>(
    `${API_ROOT}/news${path}`,
    {
      credentials: "omit",
      cache: "no-store"
    },
    { signal }
  );
  if (!response.ok) throw new Error("News could not load. Please retry.");
  return data;
}
// Public editorial reads do not use account or commerce state.
export const newsService = {
  list(topics: NewsTopic[], page: number, signal?: AbortSignal) {
    const params = new URLSearchParams({ page: String(page) });
    topics.forEach(topic => params.append("topic", topic));
    return publicNews<NewsPage>(`?${params}`, signal);
  }
};
