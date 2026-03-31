import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join, relative, resolve } from "node:path";

const ROOT = process.cwd();
const SRC_DIR = resolve(ROOT, "src");
const DIST_DIR = resolve(ROOT, "dist");
const DIST_SRC_DIR = resolve(DIST_DIR, "src");

const JS_EXT = new Set([".js", ".jsx", ".mjs", ".cjs"]);
const TS_EXT = new Set([".ts", ".tsx"]);
const TRANSPILE_EXT = new Set([...JS_EXT, ...TS_EXT]);

const transpilers = {
  ts: new Bun.Transpiler({ loader: "ts", target: "bun" }),
  tsx: new Bun.Transpiler({ loader: "tsx", target: "bun" }),
  js: new Bun.Transpiler({ loader: "js", target: "bun" }),
  jsx: new Bun.Transpiler({ loader: "jsx", target: "bun" })
};

const macroPrelude = [
  "const MACRO = globalThis.MACRO ?? {",
  `  VERSION: ${JSON.stringify(process.env.CLAUDE_CODE_VERSION ?? "0.0.0-local")},`,
  `  BUILD_TIME: ${JSON.stringify(process.env.CLAUDE_CODE_BUILD_TIME ?? new Date().toISOString())},`,
  `  FEEDBACK_CHANNEL: ${JSON.stringify(process.env.CLAUDE_CODE_FEEDBACK_CHANNEL ?? "https://github.com/anthropics/claude-code/issues")},`,
  `  PACKAGE_URL: ${JSON.stringify(process.env.CLAUDE_CODE_PACKAGE_URL ?? "claude-code")},`,
  `  ISSUES_EXPLAINER: ${JSON.stringify(process.env.CLAUDE_CODE_ISSUES_EXPLAINER ?? "open an issue in your preferred tracker")},`,
  `  VERSION_CHANGELOG: ${JSON.stringify(process.env.CLAUDE_CODE_VERSION_CHANGELOG ?? "")}`,
  "};",
  ""
].join("\n");

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const abs = join(dir, entry);
    const st = statSync(abs);
    if (st.isDirectory()) {
      out.push(...walk(abs));
    } else {
      out.push(abs);
    }
  }
  return out;
}

function ensureDir(filePath: string): void {
  mkdirSync(dirname(filePath), { recursive: true });
}

function getTranspilerKey(ext: string): keyof typeof transpilers {
  if (ext === ".tsx") return "tsx";
  if (ext === ".jsx") return "jsx";
  if (ext === ".ts") return "ts";
  return "js";
}

rmSync(DIST_DIR, { recursive: true, force: true });
mkdirSync(DIST_SRC_DIR, { recursive: true });

const files = walk(SRC_DIR);
let transpiled = 0;
let copied = 0;

for (const inputPath of files) {
  const rel = relative(SRC_DIR, inputPath);
  const isDts = rel.endsWith(".d.ts");
  const ext = extname(inputPath);
  const outRel =
    !isDts && TS_EXT.has(ext) ? rel.replace(/\.(ts|tsx)$/u, ".js") : rel;
  const outputPath = join(DIST_SRC_DIR, outRel);
  ensureDir(outputPath);

  if (!isDts && TRANSPILE_EXT.has(ext)) {
    const source = readFileSync(inputPath, "utf8");
    const key = getTranspilerKey(ext);
    const code = transpilers[key].transformSync(source);
    const finalCode = code.includes("MACRO.") ? `${macroPrelude}${code}` : code;
    writeFileSync(outputPath, finalCode, "utf8");
    if (ext === ".tsx") {
      const jsxAliasPath = join(DIST_SRC_DIR, rel.replace(/\.tsx$/u, ".jsx"));
      ensureDir(jsxAliasPath);
      writeFileSync(jsxAliasPath, finalCode, "utf8");
    }
    transpiled += 1;
  } else {
    cpSync(inputPath, outputPath);
    copied += 1;
  }
}

const cliWrapper = join(DIST_DIR, "cli.js");
const mcpWrapper = join(DIST_DIR, "mcp.js");
writeFileSync(
  cliWrapper,
  "#!/usr/bin/env bun\nimport './src/entrypoints/cli.js';\n",
  "utf8"
);
writeFileSync(
  mcpWrapper,
  "#!/usr/bin/env bun\nimport './src/entrypoints/mcp.js';\n",
  "utf8"
);
chmodSync(cliWrapper, 0o755);
chmodSync(mcpWrapper, 0o755);

if (!existsSync(join(DIST_SRC_DIR, "entrypoints", "cli.js"))) {
  console.error("Build failed: dist/src/entrypoints/cli.js was not generated.");
  process.exit(1);
}

console.log(`Build complete: ${transpiled} transpiled, ${copied} copied.`);
