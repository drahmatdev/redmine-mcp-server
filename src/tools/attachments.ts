import { z } from "zod";
import { server } from "../context.js";
import { client } from "../context.js";
import { READ_ONLY, DESTRUCTIVE, NON_IDEMPOTENT_WRITE } from "../utils/annotations.js";
import { isToolError } from "../utils/errors.js";
import type { Attachment } from "../types.js";

server.registerTool("redmine_attachment_get", {
  description: "Get attachment metadata by ID.",
  inputSchema: z.object({ id: z.number().describe("Attachment ID. Required.") }),
  annotations: READ_ONLY,
}, async (input) => {
  const r = await client.get<{ attachment: Attachment }>(`/attachments/${input.id}.json`);
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(r.attachment, null, 2) }] };
});

server.registerTool("redmine_attachment_delete", {
  description: "Delete an attachment.",
  inputSchema: z.object({ id: z.number().describe("Attachment ID. Required.") }),
  annotations: DESTRUCTIVE,
}, async (input) => {
  const r = await client.delete(`/attachments/${input.id}.json`);
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: `Attachment #${input.id} deleted.` }] };
});

server.registerTool("redmine_upload_file", {
  description:
    "Upload a file to Redmine and return an upload token. Use the token in redmine_issue_create or redmine_issue_update uploads field. " +
    "Provide the file content as a base64-encoded string; the server decodes it to raw binary before sending to Redmine.",
  inputSchema: z.object({
    file_content_base64: z.string().describe(
      "Base64-encoded file content. The server decodes this to raw binary before transmission to Redmine.",
    ),
    filename: z.string().describe("Original filename including extension."),
  }),
  annotations: NON_IDEMPOTENT_WRITE,
}, async (input) => {
  const binaryBuffer = Buffer.from(input.file_content_base64, "base64");

  const REDMINE_URL = process.env["REDMINE_URL"] ?? "";
  const REDMINE_API_KEY = process.env["REDMINE_API_KEY"] ?? "";
  const url = `${REDMINE_URL.replace(/\/+$/, "")}/uploads.json`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "X-Redmine-API-Key": REDMINE_API_KEY,
        "Content-Type": "application/octet-stream",
        "Accept": "application/json",
      },
      body: binaryBuffer,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { isError: true as const, content: [{ type: "text" as const, text: `Network error uploading file: ${msg}` }] };
  }

  if (!response.ok) {
    return {
      isError: true as const,
      content: [{ type: "text" as const, text: `File upload failed (HTTP ${response.status}). Check file size against Redmine Administration > Settings > Files limit.` }],
    };
  }

  const json = await response.json() as { upload: { token: string } };
  return {
    content: [
      {
        type: "text" as const,
        text:
          `File uploaded successfully.\n` +
          `Token: ${json.upload.token}\n` +
          `Use this token in issue create/update via the uploads array: [{ token: "${json.upload.token}", filename: "${input.filename}", content_type: "application/octet-stream" }]`,
      },
    ],
  };
});

server.registerTool("redmine_project_files_list", {
  description: "List files attached to a project.",
  inputSchema: z.object({
    project_id: z.union([z.number(), z.string()]).describe("Project numeric ID or string identifier. Required."),
  }),
  annotations: READ_ONLY,
}, async (input) => {
  const r = await client.get<{ files: Attachment[] }>(`/projects/${input.project_id}/files.json`);
  if (isToolError(r)) return r;
  return { content: [{ type: "text" as const, text: JSON.stringify(r.files, null, 2) }] };
});
