import { readHelpArticle, readHelpIndex, readHelpSearch } from "../domain/help";

/** A file the Help build wrote to public/help, from this site. */
async function helpFile(path: string): Promise<unknown> {
  const response = await fetch(path, { headers: { Accept: "application/json" } });
  // A missing file is answered with the application page, so anything but JSON is missing.
  if (!response.ok || !response.headers.get("content-type")?.includes("json")) throw new Error("This article is unavailable.");
  return response.json();
}

export const helpService = {
  index: async () => readHelpIndex(await helpFile("/help/index.json")),
  search: async () => readHelpSearch(await helpFile("/help/search.json")),
  article: async (section: string, slug: string) =>
    readHelpArticle(await helpFile(`/help/data/${encodeURIComponent(section)}/${encodeURIComponent(slug)}.json`), section, slug)
};
