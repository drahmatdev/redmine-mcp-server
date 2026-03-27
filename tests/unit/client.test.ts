import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { RedmineClient } from "../../src/client.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  }) as Response;
}

// ---------------------------------------------------------------------------
// RedmineClient unit tests
// ---------------------------------------------------------------------------

describe("RedmineClient", () => {
  const BASE_URL = "https://redmine.example.com";
  const API_KEY = "test_api_key";

  let client: RedmineClient;

  beforeEach(() => {
    client = new RedmineClient(BASE_URL, API_KEY);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  // -------------------------------------------------------------------------
  // Successful GET
  // -------------------------------------------------------------------------

  it("sends X-Redmine-API-Key header on GET requests", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      makeResponse(200, { issues: [] }),
    );

    await client.get("/issues.json");

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${BASE_URL}/issues.json`);
    expect((init.headers as Record<string, string>)["X-Redmine-API-Key"]).toBe(API_KEY);
  });

  it("appends query params to GET URL", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      makeResponse(200, { issues: [], total_count: 0 }),
    );

    const params = new URLSearchParams({ project_id: "42", limit: "10" });
    await client.get("/issues.json", params);

    const [url] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("project_id=42");
    expect(url).toContain("limit=10");
  });

  // -------------------------------------------------------------------------
  // 429 retry behaviour (core requirement from constitution)
  // -------------------------------------------------------------------------

  it("retries once after 2 s on 429 and returns data on second attempt", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(makeResponse(429, { error: "rate limited" }))
      .mockResolvedValueOnce(makeResponse(200, { issues: [{ id: 1 }] }));

    let resolvedValue: unknown;
    const promise = client.get("/issues.json").then((v) => {
      resolvedValue = v;
    });

    // Before the 2 s timer, the second call has NOT been made
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Advance time by exactly 2000 ms to trigger the delayed retry
    await vi.advanceTimersByTimeAsync(2000);
    await promise;

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(resolvedValue).toEqual({ issues: [{ id: 1 }] });
  });

  it("returns toolError after 429 if second attempt also fails", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(makeResponse(429, {}))
      .mockResolvedValueOnce(makeResponse(429, {}));

    const promise = client.get("/issues.json");
    await vi.advanceTimersByTimeAsync(2000);
    const result = await promise;

    expect(result).toMatchObject({ isError: true });
    expect((result as { content: { text: string }[] }).content[0].text).toMatch(/rate limit/i);
  });

  // -------------------------------------------------------------------------
  // 4xx / 5xx error handling
  // -------------------------------------------------------------------------

  it("returns toolError with actionable message on 401", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(makeResponse(401, {}));

    const result = await client.get("/issues.json") as { isError: boolean; content: { text: string }[] };
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/api key/i);
  });

  it("returns toolError with actionable message on 403", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(makeResponse(403, {}));

    const result = await client.get("/issues.json") as { isError: boolean; content: { text: string }[] };
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/permission|privilege/i);
  });

  it("returns toolError on 404", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(makeResponse(404, {}));

    const result = await client.get("/issues/9999.json") as { isError: boolean };
    expect(result.isError).toBe(true);
  });

  it("returns toolError on 422 with Redmine errors included", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      makeResponse(422, { errors: ["Subject cannot be blank", "Project is invalid"] }),
    );

    const result = await client.post("/issues.json", { issue: {} }) as { isError: boolean; content: { text: string }[] };
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/Subject cannot be blank/);
  });

  it("returns toolError on network failure", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("ECONNREFUSED"));

    const result = await client.get("/issues.json") as { isError: boolean; content: { text: string }[] };
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toMatch(/network|ECONNREFUSED/i);
  });

  // -------------------------------------------------------------------------
  // POST / PUT / DELETE
  // -------------------------------------------------------------------------

  it("sends JSON body on POST", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      makeResponse(201, { issue: { id: 123 } }),
    );

    await client.post("/issues.json", { issue: { subject: "Test" } });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe("POST");
    expect(init.body).toBe(JSON.stringify({ issue: { subject: "Test" } }));
  });

  it("DELETE returns null on 204 No Content", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(null, { status: 204 }) as Response,
    );

    const result = await client.delete("/issues/1.json");
    expect(result).toBeNull();
  });
});
