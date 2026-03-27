import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { RedmineClient } from "./client.js";

// ============================================================================
// Env-var validation — single point (I5)
// ============================================================================

const REDMINE_URL = process.env["REDMINE_URL"];
const REDMINE_API_KEY = process.env["REDMINE_API_KEY"];

if (!REDMINE_URL || REDMINE_URL.trim() === "") {
  console.error(
    "[redmine-mcp-server] REDMINE_URL is not set.\n" +
      "  Set it to the base URL of your Redmine instance, e.g.:\n" +
      "  export REDMINE_URL=https://redmine.example.com",
  );
  process.exit(1);
}

if (!REDMINE_API_KEY || REDMINE_API_KEY.trim() === "") {
  console.error(
    "[redmine-mcp-server] REDMINE_API_KEY is not set.\n" +
      "  Find your API key in Redmine → My Account → API access key.\n" +
      "  SECURITY: Never embed your API key directly in MCP host config files\n" +
      "  (VS Code settings.json, Claude Code mcp.json, Cursor settings).\n" +
      "  Use an .env file and reference it via environment variable injection.",
  );
  process.exit(1);
}

// ============================================================================
// Server initialisation
// ============================================================================

export const client = new RedmineClient(REDMINE_URL.trim(), REDMINE_API_KEY.trim());

export const server = new McpServer({
  name: "redmine-mcp-server",
  version: "0.1.0",
});

// ============================================================================
// Tool registrations (imported per phase)
// Each tool file calls registerXxxTools(server, client) on import.
// ============================================================================

// Phase 4 — US1: Issues
import "./tools/issues.js";
// Phase 4 — US1: Journals
import "./tools/journals.js";

// Phase 5 — US2: Projects
import "./tools/projects.js";
// Phase 5 — US2: Memberships
import "./tools/members.js";
// Phase 5 — US2: Versions
import "./tools/versions.js";
// Phase 5 — US2: Issue Categories
import "./tools/issue-categories.js";
// Phase 5 — US2: Users
import "./tools/users.js";
// Phase 5 — US2: Groups
import "./tools/groups.js";
// Phase 5 — US2: Reference data
import "./tools/reference.js";

// Phase 6 — US3: Time Entries
import "./tools/time-entries.js";

// Phase 7 — US4: Wiki
import "./tools/wiki.js";
// Phase 7 — US4: Attachments + File uploads
import "./tools/attachments.js";
// Phase 7 — US4: News
import "./tools/news.js";
// Phase 7 — US4: Search
import "./tools/search.js";

// ============================================================================
// Start transport
// ============================================================================

const transport = new StdioServerTransport();
await server.connect(transport);
