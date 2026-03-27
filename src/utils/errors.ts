import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

/**
 * Type guard: check whether a value is a tool error result.
 * Use this in tool handlers: `if (isToolError(result)) return result;`
 */
export function isToolError(
  value: unknown,
): value is CallToolResult & { isError: true } {
  return (
    typeof value === "object" &&
    value !== null &&
    "isError" in value &&
    (value as CallToolResult).isError === true
  );
}

/**
 * Format a Redmine HTTP error into a human-readable, actionable string.
 * Includes a suggested resolution for every well-known status code.
 */
export function formatError(status: number, body: unknown): string {
  const bodyText = extractBodyText(body);

  switch (status) {
    case 401:
      return [
        `Authentication failed (HTTP 401).`,
        `Your API key is invalid or missing.`,
        `Find your API key at: Your Redmine instance → My Account → API access key.`,
        `Ensure REDMINE_API_KEY is set correctly in your environment.`,
        bodyText ? `Redmine response: ${bodyText}` : "",
      ]
        .filter(Boolean)
        .join(" ");

    case 403:
      return [
        `Permission denied (HTTP 403).`,
        `Your account does not have access to this resource or action.`,
        `Check the roles and permissions assigned to your user in Redmine Administration > Roles and Permissions.`,
        bodyText ? `Redmine response: ${bodyText}` : "",
      ]
        .filter(Boolean)
        .join(" ");

    case 404:
      return [
        `Resource not found (HTTP 404).`,
        `Check that the ID or identifier is correct and that the resource exists.`,
        `If you are using a project identifier (string), ensure it matches exactly.`,
        bodyText ? `Redmine response: ${bodyText}` : "",
      ]
        .filter(Boolean)
        .join(" ");

    case 409:
      return [
        `Conflict (HTTP 409).`,
        `The resource has been modified since your last read. Fetch the latest version and retry.`,
        bodyText ? `Redmine response: ${bodyText}` : "",
      ]
        .filter(Boolean)
        .join(" ");

    case 412:
      return [
        `Precondition failed (HTTP 412).`,
        `If you are using X-Redmine-Switch-User impersonation, the target user may be inactive or may not exist.`,
        `Verify the user login in Redmine Administration > Users.`,
        bodyText ? `Redmine response: ${bodyText}` : "",
      ]
        .filter(Boolean)
        .join(" ");

    case 413:
      return [
        `Request entity too large (HTTP 413).`,
        `The file exceeds Redmine's maximum attachment size.`,
        `Check the limit in Redmine Administration > Settings > Files.`,
        bodyText ? `Redmine response: ${bodyText}` : "",
      ]
        .filter(Boolean)
        .join(" ");

    case 422:
      return [
        `Validation failed (HTTP 422).`,
        bodyText
          ? `Redmine errors: ${bodyText}`
          : `Check that all required fields are provided and values are within accepted ranges.`,
      ].join(" ");

    case 429:
      return `Redmine rate limit reached. Please wait a moment and try again.`;

    default:
      if (status >= 500) {
        return [
          `Redmine server error (HTTP ${status}).`,
          `The Redmine instance encountered an internal error. Check the Redmine logs.`,
          bodyText ? `Response: ${bodyText}` : "",
        ]
          .filter(Boolean)
          .join(" ");
      }
      return [
        `Unexpected HTTP ${status} from Redmine.`,
        bodyText ? `Response: ${bodyText}` : "",
      ]
        .filter(Boolean)
        .join(" ");
  }
}

/**
 * Build a standard MCP tool error response.
 * Use this to return user-facing errors from tool handlers.
 */
export function toolError(message: string): CallToolResult & { isError: true } {
  return {
    isError: true,
    content: [{ type: "text", text: message }],
  };
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function extractBodyText(body: unknown): string {
  if (body === null || body === undefined) return "";
  if (typeof body === "string") return body.trim();
  if (typeof body === "object") {
    // Redmine typically wraps errors as: { "errors": ["msg1", "msg2"] }
    const obj = body as Record<string, unknown>;
    if (Array.isArray(obj["errors"])) {
      return (obj["errors"] as unknown[])
        .map((e) => String(e))
        .join("; ");
    }
    try {
      return JSON.stringify(body);
    } catch {
      return String(body);
    }
  }
  return String(body);
}
