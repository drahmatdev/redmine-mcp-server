import { z } from "zod";
import { server } from "../context.js";
import { client } from "../context.js";
import {
  READ_ONLY,
  DESTRUCTIVE,
  NON_IDEMPOTENT_WRITE,
} from "../utils/annotations.js";
import { paginationParams, paginatedResponse } from "../utils/pagination.js";
import { isToolError } from "../utils/errors.js";
import type {
  Issue,
  IssueExtended,
  IssueRelation,
} from "../types.js";

// ============================================================================
// redmine_issues_list
// ============================================================================

server.registerTool(
  "redmine_issues_list",
  {
    description:
      "List Redmine issues with optional filters. Returns open issues by default. Supports pagination.",
    inputSchema: z.object({
      project_id: z
        .union([z.string(), z.number()])
        .optional()
        .describe("Filter by project ID (number) or identifier (string)."),
      status_id: z
        .union([z.string(), z.number()])
        .optional()
        .describe(
          'Filter by status. Use "open" (default), "closed", "*" for all, or a numeric status ID.',
        ),
      tracker_id: z.number().optional().describe("Filter by tracker ID."),
      assigned_to_id: z
        .union([z.string(), z.number()])
        .optional()
        .describe('Filter by assignee user ID. Use "me" for the current user.'),
      priority_id: z.number().optional().describe("Filter by priority ID."),
      parent_id: z.number().optional().describe("Filter by parent issue ID."),
      created_on: z
        .string()
        .optional()
        .describe(
          'Date filter, e.g. ">=2024-01-01" or "><2024-01-01|2024-06-30".',
        ),
      updated_on: z
        .string()
        .optional()
        .describe("Date filter in same format as created_on."),
      sort: z
        .string()
        .optional()
        .describe('Sort column, e.g. "updated_on:desc" or "priority:asc".'),
      include: z
        .string()
        .optional()
        .describe(
          'Comma-separated additional data to include: "attachments", "relations".',
        ),
      offset: z.number().optional().describe("Skip N issues (default 0)."),
      limit: z
        .number()
        .optional()
        .describe("Max results to return (default 25, max 100)."),
    }),
    annotations: READ_ONLY,
  },
  async (input) => {
    const { offset, limit } = paginationParams(input.offset, input.limit);
    const params = new URLSearchParams();
    params.set("offset", String(offset));
    params.set("limit", String(limit));
    if (input.project_id !== undefined)
      params.set("project_id", String(input.project_id));
    if (input.status_id !== undefined)
      params.set("status_id", String(input.status_id));
    if (input.tracker_id !== undefined)
      params.set("tracker_id", String(input.tracker_id));
    if (input.assigned_to_id !== undefined)
      params.set("assigned_to_id", String(input.assigned_to_id));
    if (input.priority_id !== undefined)
      params.set("priority_id", String(input.priority_id));
    if (input.parent_id !== undefined)
      params.set("parent_id", String(input.parent_id));
    if (input.created_on !== undefined)
      params.set("created_on", input.created_on);
    if (input.updated_on !== undefined)
      params.set("updated_on", input.updated_on);
    if (input.sort !== undefined) params.set("sort", input.sort);
    if (input.include !== undefined) params.set("include", input.include);

    const result = await client.get<{
      issues: Issue[];
      total_count: number;
      offset: number;
      limit: number;
    }>("/issues.json", params);

    if (isToolError(result)) return result;

    const response = paginatedResponse(
      result.issues,
      result.total_count,
      result.offset,
      result.limit,
    );
    return { content: [{ type: "text", text: JSON.stringify(response, null, 2) }] };
  },
);

// ============================================================================
// redmine_issue_get
// ============================================================================

server.registerTool(
  "redmine_issue_get",
  {
    description:
      "Get a single Redmine issue by ID. Returns core fields only by default. Pass `include` to load journals, attachments, relations, etc.",
    inputSchema: z.object({
      id: z.number().describe("Issue ID."),
      include: z
        .string()
        .optional()
        .describe(
          'Comma-separated list of additional data: "journals", "children", "attachments", "relations", "changesets", "watchers", "allowed_statuses".',
        ),
    }),
    annotations: READ_ONLY,
  },
  async (input) => {
    const params = new URLSearchParams();
    if (input.include) params.set("include", input.include);

    const result = await client.get<{ issue: IssueExtended }>(
      `/issues/${input.id}.json`,
      params,
    );

    if (isToolError(result)) return result;
    return { content: [{ type: "text", text: JSON.stringify(result.issue, null, 2) }] };
  },
);

// ============================================================================
// redmine_issue_create
// ============================================================================

server.registerTool(
  "redmine_issue_create",
  {
    description: "Create a new issue in Redmine.",
    inputSchema: z.object({
      project_id: z
        .union([z.number(), z.string()])
        .describe("Project ID (number) or identifier (string). Required."),
      subject: z.string().describe("Issue title. Required."),
      tracker_id: z.number().optional().describe("Tracker ID (Bug, Feature, etc.)."),
      status_id: z
        .number()
        .optional()
        .describe("Status ID (defaults to project default)."),
      priority_id: z
        .number()
        .optional()
        .describe("Priority ID (defaults to project default)."),
      description: z.string().optional().describe("Full issue description."),
      assigned_to_id: z
        .number()
        .optional()
        .describe("User ID to assign the issue to."),
      category_id: z.number().optional().describe("Issue category ID."),
      fixed_version_id: z.number().optional().describe("Target version (milestone) ID."),
      parent_issue_id: z.number().optional().describe("Parent issue ID."),
      start_date: z
        .string()
        .optional()
        .describe('Start date in ISO format "YYYY-MM-DD".'),
      due_date: z
        .string()
        .optional()
        .describe('Due date in ISO format "YYYY-MM-DD".'),
      estimated_hours: z.number().optional().describe("Estimated effort in hours."),
      done_ratio: z
        .number()
        .min(0)
        .max(100)
        .optional()
        .describe("Completion percentage 0–100."),
      is_private: z.boolean().optional().describe("Mark as private issue."),
      watcher_user_ids: z
        .array(z.number())
        .optional()
        .describe("User IDs to add as watchers."),
      custom_fields: z
        .array(z.object({ id: z.number(), value: z.union([z.string(), z.array(z.string())]) }))
        .optional()
        .describe("Array of {id, value} custom field pairs."),
    }),
    annotations: NON_IDEMPOTENT_WRITE,
  },
  async (input) => {
    const { project_id, subject, ...rest } = input;
    const result = await client.post<{ issue: Issue }>("/issues.json", {
      issue: { project_id, subject, ...rest },
    });

    if (isToolError(result)) return result;
    return {
      content: [
        {
          type: "text",
          text: `Issue #${result.issue.id} created: ${result.issue.subject}\n\n${JSON.stringify(result.issue, null, 2)}`,
        },
      ],
    };
  },
);

// ============================================================================
// redmine_issue_update
// ============================================================================

server.registerTool(
  "redmine_issue_update",
  {
    description:
      "Update an existing Redmine issue. Only provided fields are changed. Use `notes` to add a journal comment.",
    inputSchema: z.object({
      id: z.number().describe("Issue ID to update. Required."),
      subject: z.string().optional().describe("New issue title."),
      tracker_id: z.number().optional().describe("New tracker ID."),
      status_id: z.number().optional().describe("New status ID."),
      priority_id: z.number().optional().describe("New priority ID."),
      description: z.string().optional().describe("New description (replaces existing)."),
      assigned_to_id: z.number().optional().describe("New assignee user ID."),
      category_id: z.number().optional().describe("New category ID."),
      fixed_version_id: z.number().optional().describe("New target version ID."),
      parent_issue_id: z.number().optional().describe("New parent issue ID."),
      start_date: z
        .string()
        .optional()
        .describe('Start date in ISO format "YYYY-MM-DD".'),
      due_date: z.string().optional().describe('Due date in ISO format "YYYY-MM-DD".'),
      estimated_hours: z.number().optional().describe("New estimated hours."),
      done_ratio: z
        .number()
        .min(0)
        .max(100)
        .optional()
        .describe("New completion percentage 0–100."),
      is_private: z.boolean().optional().describe("Change private status."),
      notes: z
        .string()
        .optional()
        .describe("Journal comment to add to the issue history."),
      private_notes: z
        .boolean()
        .optional()
        .describe("If true, the notes are private."),
      custom_fields: z
        .array(z.object({ id: z.number(), value: z.union([z.string(), z.array(z.string())]) }))
        .optional()
        .describe("Array of {id, value} custom field pairs."),
    }),
    annotations: NON_IDEMPOTENT_WRITE,
  },
  async (input) => {
    const { id, ...fields } = input;
    const result = await client.put<null>(`/issues/${id}.json`, {
      issue: fields,
    });

    if (isToolError(result)) return result;
    return {
      content: [{ type: "text", text: `Issue #${id} updated successfully.` }],
    };
  },
);

// ============================================================================
// redmine_issue_delete
// ============================================================================

server.registerTool(
  "redmine_issue_delete",
  {
    description:
      "Permanently delete a Redmine issue. This action is irreversible.",
    inputSchema: z.object({
      id: z.number().describe("Issue ID to delete. Required."),
    }),
    annotations: DESTRUCTIVE,
  },
  async (input) => {
    const result = await client.delete(`/issues/${input.id}.json`);
    if (isToolError(result)) return result;
    return {
      content: [{ type: "text", text: `Issue #${input.id} deleted.` }],
    };
  },
);

// ============================================================================
// redmine_issue_relations_list
// ============================================================================

server.registerTool(
  "redmine_issue_relations_list",
  {
    description: "List all relations for a given issue.",
    inputSchema: z.object({
      issue_id: z.number().describe("Issue ID. Required."),
    }),
    annotations: READ_ONLY,
  },
  async (input) => {
    const result = await client.get<{ relations: IssueRelation[] }>(
      `/issues/${input.issue_id}/relations.json`,
    );
    if (isToolError(result)) return result;
    return {
      content: [{ type: "text", text: JSON.stringify(result.relations, null, 2) }],
    };
  },
);

// ============================================================================
// redmine_issue_relation_create
// ============================================================================

server.registerTool(
  "redmine_issue_relation_create",
  {
    description: "Create a relation between two issues.",
    inputSchema: z.object({
      issue_id: z.number().describe("Source issue ID. Required."),
      issue_to_id: z.number().describe("Target issue ID. Required."),
      relation_type: z
        .enum([
          "relates",
          "duplicates",
          "duplicated",
          "blocks",
          "blocked",
          "precedes",
          "follows",
          "copied_to",
          "copied_from",
        ])
        .optional()
        .describe(
          'Relation type (default "relates"). Options: "relates", "duplicates", "duplicated", "blocks", "blocked", "precedes", "follows", "copied_to", "copied_from".',
        ),
      delay: z
        .number()
        .optional()
        .describe("Delay in days (used with precedes/follows)."),
    }),
    annotations: NON_IDEMPOTENT_WRITE,
  },
  async (input) => {
    const { issue_id, ...relation } = input;
    const result = await client.post<{ relation: IssueRelation }>(
      `/issues/${issue_id}/relations.json`,
      { relation },
    );
    if (isToolError(result)) return result;
    return {
      content: [
        { type: "text", text: JSON.stringify(result.relation, null, 2) },
      ],
    };
  },
);

// ============================================================================
// redmine_issue_relation_delete
// ============================================================================

server.registerTool(
  "redmine_issue_relation_delete",
  {
    description: "Delete a relation between issues.",
    inputSchema: z.object({
      id: z.number().describe("Relation ID. Required."),
    }),
    annotations: DESTRUCTIVE,
  },
  async (input) => {
    const result = await client.delete(`/relations/${input.id}.json`);
    if (isToolError(result)) return result;
    return {
      content: [{ type: "text", text: `Relation #${input.id} deleted.` }],
    };
  },
);

// ============================================================================
// redmine_issue_watcher_add  (NON_IDEMPOTENT — Redmine returns 422 on duplicate)
// ============================================================================

server.registerTool(
  "redmine_issue_watcher_add",
  {
    description:
      "Add a user as a watcher on an issue. Requires Redmine 2.3+. Note: returns an error if the user is already watching.",
    inputSchema: z.object({
      issue_id: z.number().describe("Issue ID. Required."),
      user_id: z.number().describe("User ID to add as watcher. Required."),
    }),
    annotations: NON_IDEMPOTENT_WRITE,
  },
  async (input) => {
    const result = await client.post<null>(
      `/issues/${input.issue_id}/watchers.json`,
      { user_id: input.user_id },
    );
    if (isToolError(result)) return result;
    return {
      content: [
        {
          type: "text",
          text: `User #${input.user_id} added as watcher on issue #${input.issue_id}.`,
        },
      ],
    };
  },
);

// ============================================================================
// redmine_issue_watcher_remove
// ============================================================================

server.registerTool(
  "redmine_issue_watcher_remove",
  {
    description:
      "Remove a user watcher from an issue. Requires Redmine 2.3+.",
    inputSchema: z.object({
      issue_id: z.number().describe("Issue ID. Required."),
      user_id: z.number().describe("User ID to remove from watchers. Required."),
    }),
    annotations: DESTRUCTIVE,
  },
  async (input) => {
    const result = await client.delete(
      `/issues/${input.issue_id}/watchers/${input.user_id}.json`,
    );
    if (isToolError(result)) return result;
    return {
      content: [
        {
          type: "text",
          text: `User #${input.user_id} removed from watchers on issue #${input.issue_id}.`,
        },
      ],
    };
  },
);

