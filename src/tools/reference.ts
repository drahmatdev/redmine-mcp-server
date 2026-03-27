import { z } from "zod";
import { server } from "../context.js";
import { client } from "../context.js";
import { READ_ONLY } from "../utils/annotations.js";
import { paginationParams, paginatedResponse } from "../utils/pagination.js";
import { isToolError } from "../utils/errors.js";
import type { IssueStatus, Tracker, Role, CustomField, Query } from "../types.js";

server.registerTool("redmine_issue_statuses_list", {
  description: "List all available issue statuses.",
  inputSchema: z.object({}),
  annotations: READ_ONLY,
}, async () => {
  const r = await client.get<{ issue_statuses: IssueStatus[] }>("/issue_statuses.json");
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(r.issue_statuses, null, 2) }] };
});

server.registerTool("redmine_trackers_list", {
  description: "List all trackers (Bug, Feature, Support, etc.).",
  inputSchema: z.object({}),
  annotations: READ_ONLY,
}, async () => {
  const r = await client.get<{ trackers: Tracker[] }>("/trackers.json");
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(r.trackers, null, 2) }] };
});

server.registerTool("redmine_enumerations_list", {
  description:
    'List enumerations for a given type. Use "issue_priorities" to find priority IDs, "time_entry_activities" for activity IDs.',
  inputSchema: z.object({
    type: z.enum(["issue_priorities", "time_entry_activities", "document_categories"]).describe(
      '"issue_priorities", "time_entry_activities", or "document_categories". Required.',
    ),
  }),
  annotations: READ_ONLY,
}, async (input) => {
  const r = await client.get<unknown[]>(`/enumerations/${input.type}.json`);
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(r, null, 2) }] };
});

server.registerTool("redmine_roles_list", {
  description: "List all roles defined in Redmine.",
  inputSchema: z.object({}),
  annotations: READ_ONLY,
}, async () => {
  const r = await client.get<{ roles: Role[] }>("/roles.json");
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(r.roles, null, 2) }] };
});

server.registerTool("redmine_role_get", {
  description: "Get a specific role with its permissions.",
  inputSchema: z.object({ id: z.number().describe("Role ID. Required.") }),
  annotations: READ_ONLY,
}, async (input) => {
  const r = await client.get<{ role: Role }>(`/roles/${input.id}.json`);
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(r.role, null, 2) }] };
});

server.registerTool("redmine_custom_fields_list", {
  description: "List all custom fields defined in Redmine. Requires admin privileges.",
  inputSchema: z.object({}),
  annotations: READ_ONLY,
}, async () => {
  const r = await client.get<{ custom_fields: CustomField[] }>("/custom_fields.json");
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(r.custom_fields, null, 2) }] };
});

server.registerTool("redmine_queries_list", {
  description: "List saved issue queries (filters) available in Redmine.",
  inputSchema: z.object({
    offset: z.number().optional().describe("Pagination offset (default 0)."),
    limit: z.number().optional().describe("Max results (default 25, max 100)."),
  }),
  annotations: READ_ONLY,
}, async (input) => {
  const { offset, limit } = paginationParams(input.offset, input.limit);
  const params = new URLSearchParams({ offset: String(offset), limit: String(limit) });
  const r = await client.get<{ queries: Query[]; total_count: number; offset: number; limit: number }>(
    "/queries.json", params,
  );
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(paginatedResponse(r.queries, r.total_count, r.offset, r.limit), null, 2) }] };
});
