import { execSync } from "node:child_process";
import { z } from "zod/v4";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

function run(cmd: string, args: string[], cwd: string): string {
  try {
    const result = execSync([cmd, ...args].join(" "), {
      cwd,
      encoding: "utf8",
      timeout: 120_000,
      stdio: ["ignore", "pipe", "pipe"],
    });
    return result.trim();
  } catch (err: unknown) {
    if (err && typeof err === "object" && "stdout" in err && "stderr" in err) {
      const e = err as { stdout?: string; stderr?: string; message?: string };
      const out = (e.stdout ?? "").trim();
      const errOut = (e.stderr ?? "").trim();
      return [out, errOut, e.message].filter(Boolean).join("\n").trim();
    }
    return String(err);
  }
}

function textResult(text: string) {
  return { content: [{ type: "text" as const, text: text || "(no output)" }] };
}

export function registerTools(server: McpServer): void {
  server.tool(
    "gp_push",
    "Commit all changes and push to GitHub with an AI-generated commit message",
    {
      yes: z.boolean().optional().describe("Skip confirmation prompt"),
      quiet: z.boolean().optional().describe("Suppress output"),
      message: z.string().optional().describe("Custom commit message"),
      path: z.string().optional().describe("Project directory (defaults to cwd)"),
    },
    ({ yes, quiet, message, path }) => {
      const cwd = path ?? process.cwd();
      const args: string[] = ["push"];
      if (yes) args.push("--yes");
      if (quiet) args.push("--quiet");
      if (message) args.push("--message", JSON.stringify(message));
      return textResult(run("gp", args, cwd));
    }
  );

  server.tool(
    "gp_status",
    "Show status of all watched GitPal projects",
    {},
    () => textResult(run("gp", ["status"], process.cwd()))
  );

  server.tool(
    "gp_log",
    "Show recent git commits for a project",
    {
      n: z.number().int().optional().describe("Number of commits to show"),
      json: z.boolean().optional().describe("Output as JSON array"),
      diff: z.boolean().optional().describe("Include diffs in output"),
      path: z.string().optional().describe("Project directory (defaults to cwd)"),
    },
    ({ n, json, diff, path }) => {
      const cwd = path ?? process.cwd();
      const args: string[] = ["log"];
      if (json) args.push("--json");
      if (diff) args.push("--diff");
      if (n !== undefined) args.push(String(n));
      return textResult(run("gp", args, cwd));
    }
  );

  server.tool(
    "gp_diff",
    "Show uncommitted changes in a project",
    {
      path: z.string().optional().describe("Project directory (defaults to cwd)"),
    },
    ({ path }) => {
      const cwd = path ?? process.cwd();
      return textResult(run("gp", ["diff"], cwd));
    }
  );

  server.tool(
    "gp_snapshot",
    "Commit locally without pushing to GitHub",
    {
      message: z.string().optional().describe("Snapshot commit message"),
      quiet: z.boolean().optional().describe("Suppress output, print only commit hash"),
      path: z.string().optional().describe("Project directory (defaults to cwd)"),
    },
    ({ message, quiet, path }) => {
      const cwd = path ?? process.cwd();
      const args: string[] = ["snapshot"];
      if (message) args.push("--message", JSON.stringify(message));
      if (quiet) args.push("--quiet");
      return textResult(run("gp", args, cwd));
    }
  );

  server.tool(
    "gp_undo",
    "Restore a previous git state (always snapshots current state first)",
    {
      to: z.string().optional().describe("Commit hash to restore to"),
      hard: z.boolean().optional().describe("Hard reset (resets files too)"),
      path: z.string().optional().describe("Project directory (defaults to cwd)"),
    },
    ({ to, hard, path }) => {
      const cwd = path ?? process.cwd();
      const args: string[] = ["undo"];
      if (to) args.push("--to", to);
      if (hard) args.push("--hard");
      return textResult(run("gp", args, cwd));
    }
  );

  server.tool(
    "gp_context",
    "Show the GitPal project context cheat sheet (.gp/context.md)",
    {
      path: z.string().optional().describe("Project directory (defaults to cwd)"),
    },
    ({ path }) => {
      const cwd = path ?? process.cwd();
      return textResult(run("gp", ["context"], cwd));
    }
  );

  server.tool(
    "gp_doctor",
    "Run a system health check on a GitPal project",
    {
      fix: z.boolean().optional().describe("Attempt to fix detected issues automatically"),
      path: z.string().optional().describe("Project directory (defaults to cwd)"),
    },
    ({ fix, path }) => {
      const cwd = path ?? process.cwd();
      const args: string[] = ["doctor"];
      if (fix) args.push("--fix");
      return textResult(run("gp", args, cwd));
    }
  );

  server.tool(
    "gp_digest",
    "Generate or view the GitPal Gazette daily digest",
    {
      edition: z.string().optional().describe("Edition to generate (e.g. morning, noon, evening, midnight)"),
      path: z.string().optional().describe("Project directory (defaults to cwd)"),
    },
    ({ edition, path }) => {
      const cwd = path ?? process.cwd();
      const args: string[] = ["digest"];
      if (edition) args.push(`--edition=${edition}`);
      return textResult(run("gp", args, cwd));
    }
  );

  server.tool(
    "gp_readme",
    "Regenerate README.md and update GitHub repository metadata",
    {
      path: z.string().optional().describe("Project directory (defaults to cwd)"),
    },
    ({ path }) => {
      const cwd = path ?? process.cwd();
      return textResult(run("gp", ["readme"], cwd));
    }
  );

  server.tool(
    "gp_blame",
    "Show who changed each line in a file (git blame)",
    {
      file: z.string().describe("File path to blame (relative to project root)"),
      path: z.string().optional().describe("Project directory (defaults to cwd)"),
    },
    ({ file, path }) => {
      const cwd = path ?? process.cwd();
      return textResult(run("gp", ["blame", file], cwd));
    }
  );

  server.tool(
    "gp_sync",
    "Pull latest changes from GitHub",
    {
      path: z.string().optional().describe("Project directory (defaults to cwd)"),
    },
    ({ path }) => {
      const cwd = path ?? process.cwd();
      return textResult(run("gp", ["sync"], cwd));
    }
  );

  server.tool(
    "gp_clean",
    "Remove build artifacts and untracked files from a project",
    {
      yes: z.boolean().optional().describe("Skip confirmation prompt"),
      path: z.string().optional().describe("Project directory (defaults to cwd)"),
    },
    ({ yes, path }) => {
      const cwd = path ?? process.cwd();
      const args: string[] = ["clean"];
      if (yes) args.push("--yes");
      return textResult(run("gp", args, cwd));
    }
  );

  server.tool(
    "gp_recent",
    "Show all GitPal-watched projects sorted by last activity",
    {},
    () => textResult(run("gp", ["recent"], process.cwd()))
  );

  server.tool(
    "gp_open",
    "Open the project repository on GitHub in the browser",
    {
      path: z.string().optional().describe("Project directory (defaults to cwd)"),
    },
    ({ path }) => {
      const cwd = path ?? process.cwd();
      return textResult(run("gp", ["open"], cwd));
    }
  );
}
