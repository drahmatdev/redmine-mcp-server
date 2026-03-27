import { formatError, toolError } from "./utils/errors.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

const RETRY_DELAY_MS = 2000;

/**
 * Lightweight HTTP client for the Redmine REST API.
 *
 * - Authenticates via X-Redmine-API-Key header
 * - On HTTP 429 retries once after RETRY_DELAY_MS
 * - Translates all non-2xx responses into toolError() results
 *
 * Credentials are accepted as constructor parameters; env-var validation
 * is the responsibility of the index.ts entry point (I5).
 */
export class RedmineClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;

  constructor(baseUrl: string, apiKey: string) {
    // Strip trailing slash once so all path concatenation is consistent
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.apiKey = apiKey;
  }

  // -------------------------------------------------------------------------
  // Public HTTP methods
  // -------------------------------------------------------------------------

  async get<T>(path: string, params?: URLSearchParams): Promise<T | (CallToolResult & { isError: true })> {
    const url = this.buildUrl(path, params);
    return this.request<T>("GET", url);
  }

  async post<T>(path: string, body?: unknown): Promise<T | (CallToolResult & { isError: true })> {
    const url = this.buildUrl(path);
    return this.request<T>("POST", url, body);
  }

  async put<T>(path: string, body?: unknown): Promise<T | (CallToolResult & { isError: true })> {
    const url = this.buildUrl(path);
    return this.request<T>("PUT", url, body);
  }

  async delete(path: string): Promise<null | (CallToolResult & { isError: true })> {
    const url = this.buildUrl(path);
    return this.request<null>("DELETE", url);
  }

  // -------------------------------------------------------------------------
  // Internal helpers
  // -------------------------------------------------------------------------

  private buildUrl(path: string, params?: URLSearchParams): string {
    const base = `${this.baseUrl}${path}`;
    if (params) {
      const str = params.toString();
      return str ? `${base}?${str}` : base;
    }
    return base;
  }

  private async request<T>(
    method: string,
    url: string,
    body?: unknown,
  ): Promise<T | (CallToolResult & { isError: true })> {
    const result = await this.fetchOnce<T>(method, url, body);

    // On 429, retry exactly once after RETRY_DELAY_MS
    if (isCallToolResult(result) && isRateLimitError(result)) {
      await sleep(RETRY_DELAY_MS);
      return this.fetchOnce<T>(method, url, body);
    }

    return result;
  }

  private async fetchOnce<T>(
    method: string,
    url: string,
    body?: unknown,
  ): Promise<T | (CallToolResult & { isError: true })> {
    const headers: Record<string, string> = {
      "X-Redmine-API-Key": this.apiKey,
      Accept: "application/json",
    };

    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : String(err);
      return toolError(
        `Network error connecting to Redmine at ${this.baseUrl}: ${message}. ` +
          `Check that REDMINE_URL is correct and the Redmine instance is reachable.`,
      );
    }

    if (response.status === 204 || response.status === 201) {
      // 204 No Content (successful DELETE / PUT with no body)
      // 201 Created — try to parse body, fall back to null
      if (response.status === 204 || response.headers.get("content-length") === "0") {
        return null as T;
      }
    }

    // Parse response body (best-effort)
    let responseBody: unknown;
    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      try {
        responseBody = await response.json();
      } catch {
        responseBody = null;
      }
    } else {
      try {
        responseBody = await response.text();
      } catch {
        responseBody = null;
      }
    }

    if (!response.ok) {
      return toolError(formatError(response.status, responseBody));
    }

    return responseBody as T;
  }
}

// -------------------------------------------------------------------------
// Module-level helpers
// -------------------------------------------------------------------------

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isCallToolResult(value: unknown): value is CallToolResult {
  return (
    typeof value === "object" &&
    value !== null &&
    "isError" in value &&
    (value as CallToolResult).isError === true
  );
}

function isRateLimitError(result: CallToolResult): boolean {
  return result.content.some(
    (c) =>
      c.type === "text" &&
      typeof c.text === "string" &&
      c.text.includes("rate limit"),
  );
}
