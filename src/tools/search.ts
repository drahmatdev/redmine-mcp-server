import { z } from "zod";
import { server } from "../context.js";
import { client } from "../context.js";
import { READ_ONLY } from "../utils/annotations.js";
import { paginationParams, paginatedResponse } from "../utils/pagination.js";
import { isToolError } from "../utils/errors.js";
import type { SearchResult } from "../types.js";

interface RedmineSearchResult {
  id: number;
  title: string;
  type: string;
  url: string;
  description: string;
  datetime: string;
}

interface SearchResponse {
  results: RedmineSearchResult[];
  total_count: number;
  offset: number;
  limit: number;
}

server.registerTool("redmine_search", {
  description:
    "Perform a full-text search across all Redmine content. Returns unified results with a `type` field (e.g. issue, wiki_page, news). Requires Redmine 3.3+.",
  inputSchema: z.object({
    q: z.string().describe("Search query string. Required."),
    scope: z.string().optional().describe(
      'Optional resource type filter: "issues", "wiki_pages", "news", "changesets", "documents", "messages", "projects".',
    ),
    titles_only: z.boolean().optional().describe("If true, searches titles only (faster)."),
    open_issues: z.boolean().optional().describe("If true, returns only open issues."),
    offset: z.number().optional().describe("Pagination offset (default 0)."),
    limit: z.number().optional().describe("Max results (default 25, max 100)."),
  }),
  annotations: READ_ONLY,
}, async (input) => {
  const { offset, limit } = paginationParams(input.offset, input.limit);
  const params = new URLSearchParams({ q: input.q, offset: String(offset), limit: String(limit) });
  if (input.scope) params.set("scope", input.scope);
  if (input.titles_only) params.set("titles_only", "1");
  if (input.open_issues) params.set("open_issues", "1");

  const r = await client.get<SearchResponse>("/search.json", params);
  if (isToolError(r)) return r;

  const items: SearchResult[] = r.results.map((item) => ({
    type: item.type as SearchResult["type"],
    id: item.id,
    title: item.title,
    url: item.url,
    description: item.description,
    datetime: item.datetime,
  }));

  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(paginatedResponse(items, r.total_count, r.offset, r.limit), null, 2),
      },
    ],
  };
});
