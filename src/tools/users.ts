import { z } from "zod";
import { server } from "../context.js";
import { client } from "../context.js";
import { READ_ONLY } from "../utils/annotations.js";
import { paginationParams, paginatedResponse } from "../utils/pagination.js";
import { isToolError } from "../utils/errors.js";
import type { User } from "../types.js";

server.registerTool("redmine_users_list", {
  description:
    "List Redmine users. Requires admin privileges for a full listing; non-admins see only public user data.",
  inputSchema: z.object({
    status: z.number().optional().describe(
      "Filter by status: 0=anonymous, 1=active (default), 2=registered, 3=locked, 4=all.",
    ),
    name: z.string().optional().describe("Filter by login, firstname, lastname, or email (contains search)."),
    group_id: z.number().optional().describe("Filter users belonging to a specific group."),
    offset: z.number().optional().describe("Pagination offset (default 0)."),
    limit: z.number().optional().describe("Max results (default 25, max 100)."),
  }),
  annotations: READ_ONLY,
}, async (input) => {
  const { offset, limit } = paginationParams(input.offset, input.limit);
  const params = new URLSearchParams({ offset: String(offset), limit: String(limit) });
  if (input.status !== undefined) params.set("status", String(input.status));
  if (input.name) params.set("name", input.name);
  if (input.group_id !== undefined) params.set("group_id", String(input.group_id));
  const r = await client.get<{ users: User[]; total_count: number; offset: number; limit: number }>(
    "/users.json", params,
  );
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(paginatedResponse(r.users, r.total_count, r.offset, r.limit), null, 2) }] };
});

server.registerTool("redmine_user_get", {
  description: 'Get a Redmine user by ID. Use id "current" to get the authenticated user.',
  inputSchema: z.object({
    id: z.union([z.number(), z.literal("current")]).describe(
      'User ID or "current" for the authenticated user. Required.',
    ),
    include: z.string().optional().describe('Comma-separated: "memberships", "groups".'),
  }),
  annotations: READ_ONLY,
}, async (input) => {
  const params = new URLSearchParams();
  if (input.include) params.set("include", input.include);
  const r = await client.get<{ user: User }>(`/users/${input.id}.json`, params);
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(r.user, null, 2) }] };
});

server.registerTool("redmine_my_account_get", {
  description: "Get the currently authenticated user's account details including API key.",
  inputSchema: z.object({}),
  annotations: READ_ONLY,
}, async () => {
  const r = await client.get<{ user: User }>("/my/account.json");
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(r.user, null, 2) }] };
});
