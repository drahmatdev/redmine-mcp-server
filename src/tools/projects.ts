import { z } from "zod";
import { server } from "../context.js";
import { client } from "../context.js";
import { READ_ONLY, DESTRUCTIVE, IDEMPOTENT_WRITE, NON_IDEMPOTENT_WRITE } from "../utils/annotations.js";
import { paginationParams, paginatedResponse } from "../utils/pagination.js";
import { isToolError } from "../utils/errors.js";
import type { Project } from "../types.js";

const projectIdSchema = z.union([z.number(), z.string()]).describe(
  'Project numeric ID or string identifier (e.g. "my-project").',
);
const projectIncludeSchema = z.string().optional().describe(
  'Comma-separated extras: "trackers", "issue_categories", "enabled_modules", "time_entry_activities", "issue_custom_fields".',
);

server.registerTool("redmine_projects_list", {
  description: "List all Redmine projects accessible to the current user.",
  inputSchema: z.object({
    include: projectIncludeSchema,
    offset: z.number().optional().describe("Pagination offset (default 0)."),
    limit: z.number().optional().describe("Max results (default 25, max 100)."),
  }),
  annotations: READ_ONLY,
}, async (input) => {
  const { offset, limit } = paginationParams(input.offset, input.limit);
  const params = new URLSearchParams({ offset: String(offset), limit: String(limit) });
  if (input.include) params.set("include", input.include);
  const r = await client.get<{ projects: Project[]; total_count: number; offset: number; limit: number }>(
    "/projects.json", params,
  );
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(paginatedResponse(r.projects, r.total_count, r.offset, r.limit), null, 2) }] };
});

server.registerTool("redmine_project_get", {
  description: "Get a single Redmine project by numeric ID or string identifier.",
  inputSchema: z.object({ id: projectIdSchema, include: projectIncludeSchema }),
  annotations: READ_ONLY,
}, async (input) => {
  const params = new URLSearchParams();
  if (input.include) params.set("include", input.include);
  const r = await client.get<{ project: Project }>(`/projects/${input.id}.json`, params);
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(r.project, null, 2) }] };
});

server.registerTool("redmine_project_create", {
  description: "Create a new Redmine project. Requires project-creation privileges.",
  inputSchema: z.object({
    name: z.string().describe("Project name (max 255 chars). Required."),
    identifier: z.string().describe("Unique identifier: lowercase letters, digits, hyphens (max 100 chars). Required."),
    description: z.string().optional().describe("Project description."),
    homepage: z.string().optional().describe("Project homepage URL."),
    is_public: z.boolean().optional().describe("Whether the project is public (default false)."),
    parent_id: z.number().optional().describe("Parent project ID for sub-projects."),
    inherit_members: z.boolean().optional().describe("Inherit parent project members."),
    tracker_ids: z.array(z.number()).optional().describe("Tracker IDs to enable on the project."),
    enabled_module_names: z.array(z.string()).optional().describe(
      'Module names: "issue_tracking", "time_tracking", "wiki", "news", "files", etc.',
    ),
  }),
  annotations: NON_IDEMPOTENT_WRITE,
}, async (input) => {
  const r = await client.post<{ project: Project }>("/projects.json", { project: input });
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: `Project #${r.project.id} "${r.project.name}" created.\n\n${JSON.stringify(r.project, null, 2)}` }] };
});

server.registerTool("redmine_project_update", {
  description: "Update an existing Redmine project.",
  inputSchema: z.object({
    id: projectIdSchema,
    name: z.string().optional().describe("New project name."),
    description: z.string().optional().describe("New description."),
    homepage: z.string().optional().describe("New homepage URL."),
    is_public: z.boolean().optional().describe("Change public status."),
    parent_id: z.number().optional().describe("New parent project ID."),
    inherit_members: z.boolean().optional().describe("Inherit members."),
    tracker_ids: z.array(z.number()).optional().describe("New set of enabled tracker IDs."),
    enabled_module_names: z.array(z.string()).optional().describe("New set of enabled module names."),
  }),
  annotations: NON_IDEMPOTENT_WRITE,
}, async (input) => {
  const { id, ...fields } = input;
  const r = await client.put<null>(`/projects/${id}.json`, { project: fields });
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: `Project ${id} updated.` }] };
});

server.registerTool("redmine_project_archive", {
  description: "Archive a project. Archived projects remain in the database but are hidden from listings. Requires Redmine 5.0+.",
  inputSchema: z.object({ id: projectIdSchema }),
  annotations: IDEMPOTENT_WRITE,
}, async (input) => {
  const r = await client.put<null>(`/projects/${input.id}/archive.json`);
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: `Project ${input.id} archived.` }] };
});

server.registerTool("redmine_project_unarchive", {
  description: "Unarchive a previously archived project. Requires Redmine 5.0+.",
  inputSchema: z.object({ id: projectIdSchema }),
  annotations: IDEMPOTENT_WRITE,
}, async (input) => {
  const r = await client.put<null>(`/projects/${input.id}/unarchive.json`);
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: `Project ${input.id} unarchived.` }] };
});

server.registerTool("redmine_project_delete", {
  description: "Permanently delete a Redmine project and all its data. This action is irreversible.",
  inputSchema: z.object({ id: projectIdSchema }),
  annotations: DESTRUCTIVE,
}, async (input) => {
  const r = await client.delete(`/projects/${input.id}.json`);
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: `Project ${input.id} deleted.` }] };
});
