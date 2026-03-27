/**
 * Integration test scenarios for Redmine issue tools.
 *
 * These tests document expected tool input/output behaviour and serve as a
 * specification reference.  They do NOT make real HTTP requests — all fetch
 * calls are intercepted via vi.spyOn — so they can run in CI without a live
 * Redmine instance.
 *
 * Structure: each "Q&A pair" describes a natural-language prompt (Q) and the
 * expected tool invocation & response (A).
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { RedmineClient } from "../../src/client.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  }) as Response;
}

const BASE = "https://redmine.example.com";
const KEY = "test_key_abc";

describe("Issue tool integration scenarios", () => {
  let client: RedmineClient;

  beforeEach(() => {
    client = new RedmineClient(BASE, KEY);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Q1: "List all open bugs in project alpha"
  // Expected: GET /issues.json?project_id=alpha&status_id=open&tracker_id=...
  // ──────────────────────────────────────────────────────────────────────────
  it("Q1: lists issues filtered by project and status", async () => {
    const mockIssues = [
      { id: 1, subject: "Login broken", status: { id: 1, name: "Open" } },
      { id: 2, subject: "Crash on save", status: { id: 1, name: "Open" } },
    ];
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      json(200, { issues: mockIssues, total_count: 2, offset: 0, limit: 25 }),
    );

    const params = new URLSearchParams({ project_id: "alpha", status_id: "open", offset: "0", limit: "25" });
    const result = await client.get<{ issues: unknown[]; total_count: number; offset: number; limit: number }>(
      "/issues.json", params,
    );

    expect(fetchMock).toHaveBeenCalledOnce();
    expect("issues" in result!).toBe(true);
    const typed = result as { issues: unknown[]; total_count: number };
    expect(typed.issues).toHaveLength(2);
    expect(typed.total_count).toBe(2);
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Q2: "Get details for issue #42 including its journals"
  // Expected: GET /issues/42.json?include=journals
  // ──────────────────────────────────────────────────────────────────────────
  it("Q2: fetches a single issue with journal history", async () => {
    const mockIssue = {
      id: 42,
      subject: "Fix auth flow",
      journals: [
        { id: 1, notes: "Working on it", created_on: "2024-01-10T10:00:00Z" },
      ],
    };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      json(200, { issue: mockIssue }),
    );

    const params = new URLSearchParams({ include: "journals" });
    const result = await client.get<{ issue: typeof mockIssue }>("/issues/42.json", params);

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toContain("/issues/42.json");
    expect(url).toContain("include=journals");
    expect(result).toMatchObject({ issue: { id: 42, subject: "Fix auth flow" } });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Q3: "Create a bug: 'Payment fails on checkout' in project shop, high priority"
  // Expected: POST /issues.json with project_id + subject + priority_id
  // ──────────────────────────────────────────────────────────────────────────
  it("Q3: creates a new issue and returns the created issue", async () => {
    const created = { id: 100, subject: "Payment fails on checkout", project: { id: 5, name: "shop" } };
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(json(201, { issue: created }));

    const result = await client.post<{ issue: typeof created }>("/issues.json", {
      issue: { project_id: "shop", subject: "Payment fails on checkout", priority_id: 3 },
    });

    expect(result).toMatchObject({ issue: { id: 100, subject: "Payment fails on checkout" } });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Q4: "Update issue #42 — mark it resolved and add note 'Fixed in v2.1'"
  // Expected: PUT /issues/42.json with status_id + notes
  // ──────────────────────────────────────────────────────────────────────────
  it("Q4: updates an issue status and adds a journal note", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response(null, { status: 204 }) as Response);

    const result = await client.put<null>("/issues/42.json", {
      issue: { status_id: 3, notes: "Fixed in v2.1" },
    });

    expect(result).toBeNull(); // 204 No Content → null on success
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Q5: "Delete issue #99"
  // Expected: DELETE /issues/99.json → 204
  // ──────────────────────────────────────────────────────────────────────────
  it("Q5: deletes an issue", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response(null, { status: 204 }) as Response);

    const result = await client.delete("/issues/99.json");
    expect(result).toBeNull();
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Q6: "Show relations for issue #10"
  // Expected: GET /issues/10/relations.json
  // ──────────────────────────────────────────────────────────────────────────
  it("Q6: lists relations for an issue", async () => {
    const relations = [{ id: 1, issue_id: 10, issue_to_id: 15, relation_type: "blocks" }];
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(json(200, { relations }));

    const result = await client.get<{ relations: typeof relations }>("/issues/10/relations.json");
    expect(result).toMatchObject({ relations: [{ relation_type: "blocks" }] });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Q7: "Link issue #10 to #20 as 'blocked by'"
  // Expected: POST /issues/10/relations.json with relation_type + issue_to_id
  // ──────────────────────────────────────────────────────────────────────────
  it("Q7: creates a relation between two issues", async () => {
    const relation = { id: 5, issue_id: 10, issue_to_id: 20, relation_type: "blocked_by" };
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(json(201, { relation }));

    const result = await client.post<{ relation: typeof relation }>("/issues/10/relations.json", {
      relation: { relation_type: "blocked_by", issue_to_id: 20 },
    });

    expect(result).toMatchObject({ relation: { relation_type: "blocked_by", issue_to_id: 20 } });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Q8: "Add user 7 as a watcher to issue #42"
  // Expected: POST /issues/42/watchers.json with user_id
  // ──────────────────────────────────────────────────────────────────────────
  it("Q8: adds a watcher to an issue", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response(null, { status: 204 }) as Response);

    const result = await client.post<null>("/issues/42/watchers.json", { user_id: 7 });
    expect(result).toBeNull();
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Q9: "Try to create an issue without a subject — should return error"
  // Expected: 422 Unprocessable Entity → toolError with validation message
  // ──────────────────────────────────────────────────────────────────────────
  it("Q9: returns toolError with validation messages on 422", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      json(422, { errors: ["Subject cannot be blank"] }),
    );

    const result = await client.post("/issues.json", { issue: { project_id: 1 } }) as { isError: boolean; content: { text: string }[] };
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("Subject cannot be blank");
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Q10: "Get issue #9999 — should return not-found error"
  // Expected: 404 → toolError
  // ──────────────────────────────────────────────────────────────────────────
  it("Q10: returns toolError when issue is not found (404)", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(json(404, {}));

    const result = await client.get("/issues/9999.json") as { isError: boolean; content: { text: string }[] };
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/not found|check the id/i);
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Q11: "List issues page 2 (offset=25, limit=25)"
  // Expected: returns correct pagination metadata
  // ──────────────────────────────────────────────────────────────────────────
  it("Q11: pagination offsets are forwarded correctly", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      json(200, { issues: [{ id: 26 }], total_count: 30, offset: 25, limit: 25 }),
    );

    const params = new URLSearchParams({ offset: "25", limit: "25" });
    await client.get("/issues.json", params);

    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toContain("offset=25");
    expect(url).toContain("limit=25");
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Q12: "Get my account key" — uses /my/account.json
  // ──────────────────────────────────────────────────────────────────────────
  it("Q12: fetches current user account", async () => {
    const user = { id: 1, login: "jdoe", api_key: "abc123" };
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(json(200, { user }));

    const result = await client.get<{ user: typeof user }>("/my/account.json");
    expect(result).toMatchObject({ user: { login: "jdoe" } });
  });
});
