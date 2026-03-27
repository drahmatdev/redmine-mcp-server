import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { server } from "./context.js";

// ============================================================================
// Tool registrations — static imports are safe now because tool files import
// from context.ts, not from index.ts, so there is no circular dependency.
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
