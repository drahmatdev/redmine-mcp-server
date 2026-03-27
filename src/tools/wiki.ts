import { z } from "zod";
import { server } from "../context.js";
import { client } from "../context.js";
import { READ_ONLY, DESTRUCTIVE, NON_IDEMPOTENT_WRITE } from "../utils/annotations.js";
import { isToolError } from "../utils/errors.js";
import type { WikiPage, WikiPageSummary } from "../types.js";

const projectIdSchema = z.union([z.number(), z.string()]).describe(
  "Project numeric ID or string identifier.",
);

server.registerTool("redmine_wiki_pages_list", {
  description: "List all wiki pages in a project. Returns title, author, and last updated date only (not full content). Requires Redmine 2.2+.",
  inputSchema: z.object({ project_id: projectIdSchema }),
  annotations: READ_ONLY,
}, async (input) => {
  const r = await client.get<{ wiki_pages: WikiPageSummary[] }>(
    `/projects/${input.project_id}/wiki/index.json`,
  );
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(r.wiki_pages, null, 2) }] };
});

server.registerTool("redmine_wiki_page_get", {
  description: "Read a specific wiki page by title. Returns the full page content. Requires Redmine 2.2+.",
  inputSchema: z.object({
    project_id: projectIdSchema,
    title: z.string().describe("Wiki page title (URL-safe). Required."),
    version: z.number().optional().describe("Retrieve a specific version of the page."),
  }),
  annotations: READ_ONLY,
}, async (input) => {
  const path = `/projects/${input.project_id}/wiki/${encodeURIComponent(input.title)}.json`;
  const params = new URLSearchParams();
  if (input.version !== undefined) params.set("version", String(input.version));
  const r = await client.get<{ wiki_page: WikiPage }>(path, params);
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(r.wiki_page, null, 2) }] };
});

server.registerTool("redmine_wiki_page_update", {
  description: "Create or update a wiki page. If the page does not exist it will be created. Requires Redmine 2.2+.",
  inputSchema: z.object({
    project_id: projectIdSchema,
    title: z.string().describe("Wiki page title (URL-safe). Required."),
    text: z.string().optional().describe("Full page content in Textile or Markdown format."),
    comments: z.string().optional().describe("Edit comment shown in page history."),
    parent_title: z.string().optional().describe("Title of a parent wiki page."),
    version: z.number().optional().describe("Current version number for conflict detection (optional but recommended)."),
  }),
  annotations: NON_IDEMPOTENT_WRITE,
}, async (input) => {
  const { project_id, title, ...wiki_page } = input;
  const path = `/projects/${project_id}/wiki/${encodeURIComponent(title)}.json`;
  const r = await client.put<null>(path, { wiki_page });
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: `Wiki page "${title}" updated in project ${project_id}.` }] };
});

server.registerTool("redmine_wiki_page_delete", {
  description: "Delete a wiki page. This action is irreversible. Requires Redmine 2.2+.",
  inputSchema: z.object({
    project_id: projectIdSchema,
    title: z.string().describe("Wiki page title (URL-safe). Required."),
  }),
  annotations: DESTRUCTIVE,
}, async (input) => {
  const r = await client.delete(
    `/projects/${input.project_id}/wiki/${encodeURIComponent(input.title)}.json`,
  );
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: `Wiki page "${input.title}" deleted.` }] };
});
