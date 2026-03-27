import { z } from "zod";
import { server } from "../context.js";
import { client } from "../context.js";
import { READ_ONLY, DESTRUCTIVE, NON_IDEMPOTENT_WRITE } from "../utils/annotations.js";
import { paginationParams, paginatedResponse } from "../utils/pagination.js";
import { isToolError } from "../utils/errors.js";
import type { Membership } from "../types.js";

const projectIdSchema = z.union([z.number(), z.string()]).describe(
  "Project numeric ID or string identifier.",
);

server.registerTool("redmine_memberships_list", {
  description: "List all members of a project with their roles.",
  inputSchema: z.object({
    project_id: projectIdSchema,
    offset: z.number().optional().describe("Pagination offset (default 0)."),
    limit: z.number().optional().describe("Max results (default 25, max 100)."),
  }),
  annotations: READ_ONLY,
}, async (input) => {
  const { offset, limit } = paginationParams(input.offset, input.limit);
  const params = new URLSearchParams({ offset: String(offset), limit: String(limit) });
  const r = await client.get<{ memberships: Membership[]; total_count: number; offset: number; limit: number }>(
    `/projects/${input.project_id}/memberships.json`, params,
  );
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(paginatedResponse(r.memberships, r.total_count, r.offset, r.limit), null, 2) }] };
});

server.registerTool("redmine_membership_create", {
  description: "Add a user or group to a project with specific roles.",
  inputSchema: z.object({
    project_id: projectIdSchema,
    user_id: z.number().optional().describe("User ID to add. Provide either user_id or group_id."),
    group_id: z.number().optional().describe("Group ID to add. Provide either user_id or group_id."),
    role_ids: z.array(z.number()).describe("Array of role IDs to assign. Required."),
  }),
  annotations: NON_IDEMPOTENT_WRITE,
}, async (input) => {
  const { project_id, ...membership } = input;
  const r = await client.post<{ membership: Membership }>(
    `/projects/${project_id}/memberships.json`, { membership },
  );
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(r.membership, null, 2) }] };
});

server.registerTool("redmine_membership_update", {
  description: "Update the roles of an existing project membership.",
  inputSchema: z.object({
    id: z.number().describe("Membership ID. Required."),
    role_ids: z.array(z.number()).describe("New set of role IDs. Required."),
  }),
  annotations: NON_IDEMPOTENT_WRITE,
}, async (input) => {
  const r = await client.put<null>(`/memberships/${input.id}.json`, { membership: { role_ids: input.role_ids } });
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: `Membership #${input.id} updated.` }] };
});

server.registerTool("redmine_membership_delete", {
  description: "Remove a member from a project.",
  inputSchema: z.object({ id: z.number().describe("Membership ID. Required.") }),
  annotations: DESTRUCTIVE,
}, async (input) => {
  const r = await client.delete(`/memberships/${input.id}.json`);
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: `Membership #${input.id} deleted.` }] };
});
