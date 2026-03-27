import { z } from "zod";
import { server } from "../context.js";
import { client } from "../context.js";
import { READ_ONLY, DESTRUCTIVE, NON_IDEMPOTENT_WRITE } from "../utils/annotations.js";
import { isToolError } from "../utils/errors.js";
import type { IssueCategory } from "../types.js";

const projectIdSchema = z.union([z.number(), z.string()]).describe(
  "Project numeric ID or string identifier.",
);

server.registerTool("redmine_issue_categories_list", {
  description: "List issue categories for a project.",
  inputSchema: z.object({ project_id: projectIdSchema }),
  annotations: READ_ONLY,
}, async (input) => {
  const r = await client.get<{ issue_categories: IssueCategory[] }>(
    `/projects/${input.project_id}/issue_categories.json`,
  );
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(r.issue_categories, null, 2) }] };
});

server.registerTool("redmine_issue_category_get", {
  description: "Get a specific issue category by ID.",
  inputSchema: z.object({ id: z.number().describe("Category ID. Required.") }),
  annotations: READ_ONLY,
}, async (input) => {
  const r = await client.get<{ issue_category: IssueCategory }>(`/issue_categories/${input.id}.json`);
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(r.issue_category, null, 2) }] };
});

server.registerTool("redmine_issue_category_create", {
  description: "Create an issue category in a project.",
  inputSchema: z.object({
    project_id: projectIdSchema,
    name: z.string().describe("Category name. Required."),
    assigned_to_id: z.number().optional().describe("Default assignee user ID for issues in this category."),
  }),
  annotations: NON_IDEMPOTENT_WRITE,
}, async (input) => {
  const { project_id, ...category } = input;
  const r = await client.post<{ issue_category: IssueCategory }>(
    `/projects/${project_id}/issue_categories.json`, { issue_category: category },
  );
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(r.issue_category, null, 2) }] };
});

server.registerTool("redmine_issue_category_update", {
  description: "Update an issue category.",
  inputSchema: z.object({
    id: z.number().describe("Category ID. Required."),
    name: z.string().optional().describe("New name."),
    assigned_to_id: z.number().optional().describe("New default assignee user ID."),
  }),
  annotations: NON_IDEMPOTENT_WRITE,
}, async (input) => {
  const { id, ...category } = input;
  const r = await client.put<null>(`/issue_categories/${id}.json`, { issue_category: category });
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: `Category #${id} updated.` }] };
});

server.registerTool("redmine_issue_category_delete", {
  description: "Delete an issue category.",
  inputSchema: z.object({ id: z.number().describe("Category ID. Required.") }),
  annotations: DESTRUCTIVE,
}, async (input) => {
  const r = await client.delete(`/issue_categories/${input.id}.json`);
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: `Category #${input.id} deleted.` }] };
});
