#!/usr/bin/env node
/**
 * 从 kb-server 一键同步 /opt/kb/portfolio/data.json 到本地 src/data/portfolio.json，
 * 并校验 JSON 结构合法性，方便增量更新产品/能力/案例后直接 git push 上线。
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const REMOTE = process.env.KB_PORTFOLIO_SRC || "kb-server:/opt/kb/portfolio/data.json";
const TARGET = path.resolve(process.cwd(), "src/data/portfolio.json");
const TMP = `${TARGET}.tmp`;

try {
  execFileSync("scp", ["-o", "BatchMode=yes", "-o", "ConnectTimeout=10", REMOTE, TMP], {
    stdio: "inherit",
  });
  const parsed = JSON.parse(fs.readFileSync(TMP, "utf8"));
  if (!parsed?.meta || !Array.isArray(parsed?.capabilities)) {
    throw new Error("Invalid portfolio.json schema");
  }
  fs.renameSync(TMP, TARGET);
  console.log(
    `Synced portfolio.json: ${parsed.categories?.length ?? 0} categories, ${parsed.capabilities.length} capabilities, ${parsed.projects?.length ?? 0} projects, ${parsed.cases?.length ?? 0} cases.`
  );
} catch (err) {
  if (fs.existsSync(TMP)) fs.unlinkSync(TMP);
  console.error("Failed to sync portfolio.json:", err);
  process.exit(1);
}
