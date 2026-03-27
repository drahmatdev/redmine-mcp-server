import { z } from "zod";
import { server } from "../context.js";
import { client } from "../context.js";
import { READ_ONLY } from "../utils/annotations.js";
import { paginationParams, paginatedResponse } from "../utils/pagination.js";
import { isToolError } from "../utils/errors.js";
import type { Journal, IssueExtended } from "../types.js";

// ============================================================================
// redmine_issue_journals_list
// Requires Redmine 5.0+
// ============================================================================

server.registerTool(
  "redmine_issue_journals_list",
  {
    description:
      "List journal entries (history and comments) for an issue. Requires Redmine 5.0+.",
    inputSchema: z.object({
      issue_id: z.number().describe("Issue ID. Required."),
      offset: z.number().optional().describe("Pagination offset (default 0)."),
      limit: z
        .number()
        .optional()
        .describe("Max results to return (default 25, max 100)."),
    }),
    annotations: READ_ONLY,
  },
  async (input) => {
    const { offset, limit } = paginationParams(input.offset, input.limit);

    // Journals are fetched via include=journals on the issue GET endpoint
    const params = new URLSearchParams({ include: "journals" });
    const result = await client.get<{ issue: IssueExtended }>(
      `/issues/${input.issue_id}.json`,
      params,
    );

    if (isToolError(result)) return result;

    const allJournals: Journal[] = (result as { issue: IssueExtended }).issue.journals ?? [];
    const slice = allJournals.slice(offset, offset + limit);

    const response = paginatedResponse(slice, allJournals.length, offset, limit);
    return {
      content: [{ type: "text", text: JSON.stringify(response, null, 2) }],
    };
  },
);


