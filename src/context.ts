import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { RedmineClient } from "./client.js";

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

export const client = new RedmineClient(REDMINE_URL.trim(), REDMINE_API_KEY.trim());

export const server = new McpServer({
  name: "redmine-mcp-server",
  version: "0.1.0",
});
