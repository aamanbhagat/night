#!/usr/bin/env node
import { randomUUID } from "node:crypto";
import http from "node:http";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import { createNightMcpServer } from "./create-server";
import { handleOAuthRoute, requestOrigin, resolveRemoteConfig, sendUnauthorized, verifyMcpAuth, type RemoteMcpConfig } from "./oauth";
import { listProjectFiles, projectStatus, readProjectFile, writeProjectFile } from "./project";

function text(data: unknown) {
  return { content: [{ type: "text" as const, text: typeof data === "string" ? data : JSON.stringify(data, null, 2) }] };
}

function registerLocalFileTools(server: McpServer): void {
  server.registerTool("project_status", {
    description: "Show whether the night desk server is up and where the MCP HTTP endpoint lives.",
  }, async () => text(await projectStatus()));

  server.registerTool("list_project_files", {
    description: "List project files, skipping secrets, node_modules, and build output.",
    inputSchema: { dir: z.string().optional() },
  }, async ({ dir }) => text(await listProjectFiles(dir ?? ".")));

  server.registerTool("read_project_file", {
    description: "Read a project source file.",
    inputSchema: { path: z.string() },
  }, async ({ path: relative }) => text(await readProjectFile(relative)));

  server.registerTool("write_project_file", {
    description: "Write a project source file. Secrets and dependency folders are blocked.",
    inputSchema: { path: z.string(), contents: z.string() },
  }, async ({ path: relative, contents }) => text({ wrote: await writeProjectFile(relative, contents) }));
}

function createLocalServer(allowFileTools: boolean): McpServer {
  return createNightMcpServer({
    registerExtra: allowFileTools ? registerLocalFileTools : undefined,
  });
}

async function startStdio() {
  const server = createLocalServer(true);
  await server.connect(new StdioServerTransport());
}

async function startHttp() {
  const port = Number(process.env.NIGHT_MCP_PORT || 5174);
  const host = (process.env.NIGHT_MCP_HOST || "127.0.0.1").trim();
  const remoteCfg: RemoteMcpConfig = resolveRemoteConfig();
  const allowFileTools = remoteCfg.enabled ? remoteCfg.allowFileTools : process.env.NIGHT_MCP_ALLOW_FILE_TOOLS !== "0";
  const sessions = new Map<string, StreamableHTTPServerTransport>();

  const httpServer = http.createServer(async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-Id");
    res.setHeader("Access-Control-Expose-Headers", "Mcp-Session-Id, WWW-Authenticate");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    const origin = requestOrigin(req, remoteCfg);
    const url = new URL(req.url || "/", origin);
    if (url.pathname === "/health") {
      res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(
        JSON.stringify({
          ok: true,
          name: "night-desk",
          auth: remoteCfg.mode,
          fileTools: allowFileTools,
        }),
      );
      return;
    }

    if (await handleOAuthRoute(req, res, url, remoteCfg)) return;

    if (url.pathname !== "/mcp") {
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    const authed = await verifyMcpAuth(req, remoteCfg);
    if (!authed) {
      sendUnauthorized(req, res, remoteCfg);
      return;
    }

    const sessionId = req.headers["mcp-session-id"];
    let transport = typeof sessionId === "string" ? sessions.get(sessionId) : undefined;
    if (!transport) {
      transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        onsessioninitialized: (id) => {
          sessions.set(id, transport!);
        },
      });
      transport.onclose = () => {
        if (transport?.sessionId) sessions.delete(transport.sessionId);
      };
      const server = createLocalServer(allowFileTools);
      await server.connect(transport);
    }
    await transport.handleRequest(req, res);
  });

  httpServer.listen(port, host, () => {
    console.error(
      `night MCP HTTP on http://${host}:${port}/mcp (auth=${remoteCfg.mode}, fileTools=${allowFileTools}${remoteCfg.publicUrlOverride ? `, public=${remoteCfg.publicUrlOverride}` : ""})`,
    );
  });
}

const httpMode = process.argv.includes("--http");
if (httpMode) void startHttp();
else void startStdio();
