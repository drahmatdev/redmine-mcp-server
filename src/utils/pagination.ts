import type { PaginatedResponse } from "../types.js";

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;
const MIN_OFFSET = 0;

/**
 * Normalise and clamp pagination parameters.
 * Returns safe { offset, limit } values ready to pass to Redmine API.
 */
export function paginationParams(
  offset?: number,
  limit?: number,
): { offset: number; limit: number } {
  const safeOffset = Math.max(MIN_OFFSET, offset ?? 0);
  const safeLimit = Math.min(MAX_LIMIT, Math.max(1, limit ?? DEFAULT_LIMIT));
  return { offset: safeOffset, limit: safeLimit };
}

/**
 * Wrap a list of items in the standard PaginatedResponse envelope.
 */
export function paginatedResponse<T>(
  items: T[],
  total_count: number,
  offset: number,
  limit: number,
): PaginatedResponse<T> {
  return { items, total_count, offset, limit };
}

/**
 * Build the URLSearchParams query string fragment for pagination.
 */
export function paginationQuery(offset: number, limit: number): URLSearchParams {
  const params = new URLSearchParams();
  params.set("offset", String(offset));
  params.set("limit", String(limit));
  return params;
}
