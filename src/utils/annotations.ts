import type { ToolAnnotations } from "@modelcontextprotocol/sdk/types.js";

/**
 * Read-only tools: safe to call without confirmation.
 * No side effects on Redmine data.
 */
export const READ_ONLY: ToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

/**
 * Destructive tools: permanently delete a resource.
 * MCP host SHOULD surface a confirmation prompt.
 */
export const DESTRUCTIVE: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: false,
  openWorldHint: true,
};

/**
 * Idempotent write tools: calling with the same input multiple times
 * produces the same state (e.g. update, set a field to a value).
 */
export const IDEMPOTENT_WRITE: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

/**
 * Non-idempotent write tools: creates a new resource each call,
 * or has observable side-effects that differ per call.
 */
export const NON_IDEMPOTENT_WRITE: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: true,
};
