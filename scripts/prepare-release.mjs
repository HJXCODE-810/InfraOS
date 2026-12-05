import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
} from "node:fs";
import { resolve, join, relative, extname, dirname } from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { parseEnv } from "node:util";
import { createRequire } from "node:module";

const root = resolve("."),
  web = join(root, "apps/web");
if (!process.argv.includes("--skip-build"))
  execFileSync(
    process.execPath,
    [
      join(
        dirname(
          createRequire(join(web, "package.json")).resolve("vite/package.json"),
        ),
        "bin/vite.js",
      ),
      "build",
    ],
    { cwd: web, stdio: "inherit", windowsHide: true },
  );
if (!existsSync(join(web, "dist/index.html")))
  throw new Error("Build the web app before packaging.");
const release = join(root, "release");
mkdirSync(release, { recursive: true });
const staging = mkdtempSync(join(release, "package-"));
const extensions = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".mjs",
  ".json",
  ".css",
  ".html",
  ".md",
  ".yml",
  ".yaml",
  ".svg",
]);
const skip = new Set([
  "node_modules",
  ".git",
  ".vite",
  "coverage",
  "test-results",
  "playwright-report",
]);
function copy(source, destination) {
  for (const entry of readdirSync(source, { withFileTypes: true })) {
    if (
      entry.isSymbolicLink() ||
      skip.has(entry.name) ||
      entry.name.startsWith(".env")
    )
      continue;
    const from = join(source, entry.name),
      to = join(destination, entry.name);
    if (entry.isDirectory()) {
      mkdirSync(to, { recursive: true });
      copy(from, to);
    } else if (extensions.has(extname(entry.name))) copyFileSync(from, to);
  }
}
for (const directory of [
  "apps",
  "packages",
  "scripts",
  "tests",
  "docs",
  ".github",
]) {
  const target = join(staging, directory);
  mkdirSync(target, { recursive: true });
  copy(join(root, directory), target);
}
for (const name of [
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "vitest.config.ts",
  "playwright.config.ts",
  "README.md",
  "AGENTS.md",
])
  copyFileSync(join(root, name), join(staging, name));
writeFileSync(
  join(staging, "RUN-RELEASE.md"),
  "# Run InfraTwin OS\n\nRequires Node.js >=22.12 and npm. From this extracted directory:\n\n```powershell\nnpm ci\nnpm start\n```\n\nOpen http://127.0.0.1:3001. Built frontend included. No API key or Docker required. npm ci needs package-registry access. To test this release: npm run release:smoke. All supply networks are synthetic; this is not electrical power flow.\n",
);
const files = [];
function manifest(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true }).sort(
    (a, b) => a.name.localeCompare(b.name),
  )) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) manifest(path);
    else {
      const bytes = readFileSync(path);
      files.push({
        path: relative(staging, path).replaceAll("\\", "/"),
        bytes: bytes.length,
        sha256: createHash("sha256").update(bytes).digest("hex"),
      });
    }
  }
}
manifest(staging);
// Inspect contents too: extension filtering alone cannot establish a safe release.
const environments = [process.env];
for (const directory of [root, web])
  for (const filename of [
    ".env",
    ".env.local",
    ".env.development",
    ".env.development.local",
    ".env.production",
    ".env.production.local",
  ]) {
    const path = join(directory, filename);
    if (existsSync(path))
      environments.push(parseEnv(readFileSync(path, "utf8")));
  }
const credentials = new Set(
  environments.flatMap((environment) =>
    Object.entries(environment)
      .filter(
        ([key, value]) =>
          /KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL/i.test(key) &&
          value &&
          value.length >= 8 &&
          !/^(your_|example|placeholder)/i.test(value),
      )
      .map(([, value]) => value),
  ),
);
for (const file of files) {
  const content = readFileSync(join(staging, file.path));
  if ([...credentials].some((value) => content.includes(Buffer.from(value))))
    throw new Error(
      "Release contains a configured credential. No archive was produced; remove the credential from distributable content.",
    );
}
writeFileSync(
  join(staging, "RELEASE-MANIFEST.json"),
  JSON.stringify(
    {
      product: "InfraTwin OS",
      version: 1,
      configuredCredentialsChecked: true,
      files,
    },
    null,
    2,
  ),
);
const archive = join(release, "infratwin-os.tar.gz");
execFileSync("tar", ["-czf", archive, "-C", staging, "."], {
  stdio: "inherit",
  windowsHide: true,
});
writeFileSync(join(release, "latest-package.txt"), staging);
console.log(
  JSON.stringify({
    archive,
    staging,
    files: files.length,
    credentials: "Environment files, Git metadata and dependencies excluded",
  }),
);
