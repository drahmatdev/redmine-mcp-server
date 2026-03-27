import { z } from "zod";
import { server } from "../context.js";
import { client } from "../context.js";
import { READ_ONLY, DESTRUCTIVE, NON_IDEMPOTENT_WRITE } from "../utils/annotations.js";
import { paginationParams, paginatedResponse } from "../utils/pagination.js";
import { isToolError } from "../utils/errors.js";
import type { TimeEntry } from "../types.js";

server.registerTool("redmine_time_entries_list", {
  description: "List time entries with optional filters.",
  inputSchema: z.object({
    project_id: z.union([z.number(), z.string()]).optional().describe("Filter by project ID or identifier."),
    issue_id: z.number().optional().describe("Filter by issue ID."),
    user_id: z.number().optional().describe("Filter by user ID."),
    activity_id: z.number().optional().describe("Filter by activity ID."),
    from: z.string().optional().describe('Start date filter "YYYY-MM-DD".'),
    to: z.string().optional().describe('End date filter "YYYY-MM-DD".'),
    offset: z.number().optional().describe("Pagination offset (default 0)."),
    limit: z.number().optional().describe("Max results (default 25, max 100)."),
  }),
  annotations: READ_ONLY,
}, async (input) => {
  const { offset, limit } = paginationParams(input.offset, input.limit);
  const params = new URLSearchParams({ offset: String(offset), limit: String(limit) });
  if (input.project_id !== undefined) params.set("project_id", String(input.project_id));
  if (input.issue_id !== undefined) params.set("issue_id", String(input.issue_id));
  if (input.user_id !== undefined) params.set("user_id", String(input.user_id));
  if (input.activity_id !== undefined) params.set("activity_id", String(input.activity_id));
  if (input.from) params.set("from", input.from);
  if (input.to) params.set("to", input.to);
  const r = await client.get<{ time_entries: TimeEntry[]; total_count: number; offset: number; limit: number }>(
    "/time_entries.json", params,
  );
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(paginatedResponse(r.time_entries, r.total_count, r.offset, r.limit), null, 2) }] };
});

server.registerTool("redmine_time_entry_get", {
  description: "Get a specific time entry by ID.",
  inputSchema: z.object({ id: z.number().describe("Time entry ID. Required.") }),
  annotations: READ_ONLY,
}, async (input) => {
  const r = await client.get<{ time_entry: TimeEntry }>(`/time_entries/${input.id}.json`);
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(r.time_entry, null, 2) }] };
});

server.registerTool("redmine_time_entry_create", {
  description: "Log time against an issue or project.",
  inputSchema: z.object({
    hours: z.number().positive().describe("Hours to log. Required (must be > 0)."),
    activity_id: z.number().describe("Activity ID (use redmine_enumerations_list with type=time_entry_activities). Required."),
    project_id: z.union([z.number(), z.string()]).optional().describe("Project ID or identifier. Required if issue_id not provided."),
    issue_id: z.number().optional().describe("Issue ID to log time against."),
    spent_on: z.string().optional().describe('Date "YYYY-MM-DD" (defaults to today).'),
    comments: z.string().optional().describe("Description of work done."),
    user_id: z.number().optional().describe("User ID (admin only; defaults to authenticated user)."),
    custom_fields: z
      .array(z.object({ id: z.number(), value: z.string() }))
      .optional()
      .describe("Custom field values."),
  }),
  annotations: NON_IDEMPOTENT_WRITE,
}, async (input) => {
  const r = await client.post<{ time_entry: TimeEntry }>("/time_entries.json", { time_entry: input });
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: `Time entry #${r.time_entry.id} created (${r.time_entry.hours}h).\n\n${JSON.stringify(r.time_entry, null, 2)}` }] };
});

server.registerTool("redmine_time_entry_update", {
  description: "Update an existing time entry.",
  inputSchema: z.object({
    id: z.number().describe("Time entry ID. Required."),
    hours: z.number().positive().optional().describe("New hours (must be > 0)."),
    activity_id: z.number().optional().describe("New activity ID."),
    project_id: z.union([z.number(), z.string()]).optional().describe("New project ID or identifier."),
    issue_id: z.number().optional().describe("New issue ID."),
    spent_on: z.string().optional().describe('New date "YYYY-MM-DD".'),
    comments: z.string().optional().describe("New work description."),
    custom_fields: z
      .array(z.object({ id: z.number(), value: z.string() }))
      .optional()
      .describe("Custom field values."),
  }),
  annotations: NON_IDEMPOTENT_WRITE,
}, async (input) => {
  const { id, ...fields } = input;
  const r = await client.put<null>(`/time_entries/${id}.json`, { time_entry: fields });
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: `Time entry #${id} updated.` }] };
});

server.registerTool("redmine_time_entry_delete", {
  description: "Delete a time entry.",
  inputSchema: z.object({ id: z.number().describe("Time entry ID. Required.") }),
  annotations: DESTRUCTIVE,
}, async (input) => {
  const r = await client.delete(`/time_entries/${input.id}.json`);
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: `Time entry #${input.id} deleted.` }] };
});
