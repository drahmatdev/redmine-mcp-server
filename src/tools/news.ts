import { z } from "zod";
import { server } from "../context.js";
import { client } from "../context.js";
import { READ_ONLY } from "../utils/annotations.js";
import { paginationParams, paginatedResponse } from "../utils/pagination.js";
import { isToolError } from "../utils/errors.js";
import type { NewsItem } from "../types.js";

server.registerTool("redmine_news_list", {
  description: "List news items globally or filtered by project.",
  inputSchema: z.object({
    project_id: z.union([z.number(), z.string()]).optional().describe(
      "Filter by project ID or identifier. Omit for global news feed.",
    ),
    offset: z.number().optional().describe("Pagination offset (default 0)."),
    limit: z.number().optional().describe("Max results (default 25, max 100)."),
  }),
  annotations: READ_ONLY,
}, async (input) => {
  const { offset, limit } = paginationParams(input.offset, input.limit);
  const params = new URLSearchParams({ offset: String(offset), limit: String(limit) });
  const path = input.project_id !== undefined
    ? `/projects/${input.project_id}/news.json`
    : "/news.json";
  const r = await client.get<{ news: NewsItem[]; total_count: number; offset: number; limit: number }>(
    path, params,
  );
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(paginatedResponse(r.news, r.total_count, r.offset, r.limit), null, 2) }] };
});
