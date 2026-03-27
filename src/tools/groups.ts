import { z } from "zod";
import { server } from "../context.js";
import { client } from "../context.js";
import { READ_ONLY, DESTRUCTIVE, IDEMPOTENT_WRITE, NON_IDEMPOTENT_WRITE } from "../utils/annotations.js";
import { paginationParams, paginatedResponse } from "../utils/pagination.js";
import { isToolError } from "../utils/errors.js";
import type { Group } from "../types.js";

server.registerTool("redmine_groups_list", {
  description: "List all groups. Requires admin privileges.",
  inputSchema: z.object({
    offset: z.number().optional().describe("Pagination offset (default 0)."),
    limit: z.number().optional().describe("Max results (default 25, max 100)."),
  }),
  annotations: READ_ONLY,
}, async (input) => {
  const { offset, limit } = paginationParams(input.offset, input.limit);
  const params = new URLSearchParams({ offset: String(offset), limit: String(limit) });
  const r = await client.get<{ groups: { id: number; name: string }[]; total_count: number; offset: number; limit: number }>(
    "/groups.json", params,
  );
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(paginatedResponse(r.groups, r.total_count, r.offset, r.limit), null, 2) }] };
});

server.registerTool("redmine_group_get", {
  description: "Get a specific group with its members.",
  inputSchema: z.object({
    id: z.number().describe("Group ID. Required."),
    include: z.string().optional().describe('"memberships" or "users".'),
  }),
  annotations: READ_ONLY,
}, async (input) => {
  const params = new URLSearchParams();
  if (input.include) params.set("include", input.include);
  const r = await client.get<{ group: Group }>(`/groups/${input.id}.json`, params);
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(r.group, null, 2) }] };
});

server.registerTool("redmine_group_create", {
  description: "Create a new group.",
  inputSchema: z.object({
    name: z.string().describe("Group name. Required."),
    user_ids: z.array(z.number()).optional().describe("Initial user IDs to add to the group."),
  }),
  annotations: NON_IDEMPOTENT_WRITE,
}, async (input) => {
  const r = await client.post<{ group: Group }>("/groups.json", { group: input });
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: `Group #${r.group.id} "${r.group.name}" created.\n\n${JSON.stringify(r.group, null, 2)}` }] };
});

server.registerTool("redmine_group_update", {
  description: "Update a group's name.",
  inputSchema: z.object({
    id: z.number().describe("Group ID. Required."),
    name: z.string().describe("New group name. Required."),
  }),
  annotations: NON_IDEMPOTENT_WRITE,
}, async (input) => {
  const r = await client.put<null>(`/groups/${input.id}.json`, { group: { name: input.name } });
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: `Group #${input.id} updated.` }] };
});

server.registerTool("redmine_group_delete", {
  description: "Delete a group. Members lose any project roles granted via this group.",
  inputSchema: z.object({ id: z.number().describe("Group ID. Required.") }),
  annotations: DESTRUCTIVE,
}, async (input) => {
  const r = await client.delete(`/groups/${input.id}.json`);
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: `Group #${input.id} deleted.` }] };
});

server.registerTool("redmine_group_user_add", {
  description: "Add a user to a group.",
  inputSchema: z.object({
    group_id: z.number().describe("Group ID. Required."),
    user_id: z.number().describe("User ID to add. Required."),
  }),
  annotations: IDEMPOTENT_WRITE,
}, async (input) => {
  const r = await client.post<null>(`/groups/${input.group_id}/users.json`, { user_id: input.user_id });
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: `User #${input.user_id} added to group #${input.group_id}.` }] };
});

server.registerTool("redmine_group_user_remove", {
  description: "Remove a user from a group.",
  inputSchema: z.object({
    group_id: z.number().describe("Group ID. Required."),
    user_id: z.number().describe("User ID to remove. Required."),
  }),
  annotations: DESTRUCTIVE,
}, async (input) => {
  const r = await client.delete(`/groups/${input.group_id}/users/${input.user_id}.json`);
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: `User #${input.user_id} removed from group #${input.group_id}.` }] };
});
