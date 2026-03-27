import { z } from "zod";
import { server } from "../context.js";
import { client } from "../context.js";
import { READ_ONLY, DESTRUCTIVE, NON_IDEMPOTENT_WRITE } from "../utils/annotations.js";
import { isToolError } from "../utils/errors.js";
import type { Version } from "../types.js";

const projectIdSchema = z.union([z.number(), z.string()]).describe(
  "Project numeric ID or string identifier.",
);
const statusSchema = z.enum(["open", "locked", "closed"]).optional().describe(
  '"open" (default), "locked", or "closed".',
);
const sharingSchema = z.enum(["none", "descendants", "hierarchy", "tree", "system"]).optional().describe(
  'Sharing scope: "none" (default), "descendants", "hierarchy", "tree", "system".',
);

server.registerTool("redmine_versions_list", {
  description: "List all versions (milestones) for a project.",
  inputSchema: z.object({ project_id: projectIdSchema }),
  annotations: READ_ONLY,
}, async (input) => {
  const r = await client.get<{ versions: Version[] }>(`/projects/${input.project_id}/versions.json`);
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(r.versions, null, 2) }] };
});

server.registerTool("redmine_version_get", {
  description: "Get a specific version by ID.",
  inputSchema: z.object({ id: z.number().describe("Version ID. Required.") }),
  annotations: READ_ONLY,
}, async (input) => {
  const r = await client.get<{ version: Version }>(`/versions/${input.id}.json`);
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(r.version, null, 2) }] };
});

server.registerTool("redmine_version_create", {
  description: "Create a new version (milestone) in a project.",
  inputSchema: z.object({
    project_id: projectIdSchema,
    name: z.string().describe("Version name. Required."),
    description: z.string().optional().describe("Description."),
    status: statusSchema,
    due_date: z.string().optional().describe('Due date in ISO format "YYYY-MM-DD".'),
    sharing: sharingSchema,
  }),
  annotations: NON_IDEMPOTENT_WRITE,
}, async (input) => {
  const { project_id, ...version } = input;
  const r = await client.post<{ version: Version }>(`/projects/${project_id}/versions.json`, { version });
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: `Version #${r.version.id} "${r.version.name}" created.\n\n${JSON.stringify(r.version, null, 2)}` }] };
});

server.registerTool("redmine_version_update", {
  description: "Update a version.",
  inputSchema: z.object({
    id: z.number().describe("Version ID. Required."),
    name: z.string().optional().describe("New name."),
    description: z.string().optional().describe("New description."),
    status: statusSchema,
    due_date: z.string().optional().describe('New due date "YYYY-MM-DD".'),
    sharing: sharingSchema,
  }),
  annotations: NON_IDEMPOTENT_WRITE,
}, async (input) => {
  const { id, ...version } = input;
  const r = await client.put<null>(`/versions/${id}.json`, { version });
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: `Version #${id} updated.` }] };
});

server.registerTool("redmine_version_delete", {
  description: "Delete a version. Issues assigned to this version will have their target version cleared.",
  inputSchema: z.object({ id: z.number().describe("Version ID. Required.") }),
  annotations: DESTRUCTIVE,
}, async (input) => {
  const r = await client.delete(`/versions/${input.id}.json`);
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: `Version #${input.id} deleted.` }] };
});
