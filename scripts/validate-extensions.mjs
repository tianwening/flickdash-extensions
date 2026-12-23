#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ID_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;
const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const VALID_PLATFORMS = new Set(["macos", "windows"]);
const VALID_MODES = new Set(["view", "no-view"]);
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_EXT_BYTES = 16 * 1024 * 1024;
const SENSITIVE_NAME_RE =
  /^(?:\.env(?:\..+)?|.*\.pem|.*\.key|id_rsa|id_ed25519|credentials\.json|secrets\.json)$/i;

function walkFiles(rootDir) {
  const results = [];
  const stack = [rootDir];
  while (stack.length > 0) {
    const current = stack.pop();
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const fullPath = path.join(current, entry.name);
      if (entry.isSymbolicLink()) {
        throw new Error(`Symbolic links are not allowed: ${path.relative(rootDir, fullPath)}`);
      }
      if (entry.isDirectory()) {
        if (entry.name === "node_modules" || entry.name === ".git") {
          throw new Error(`Forbidden directory: ${path.relative(rootDir, fullPath)}`);
        }
        stack.push(fullPath);
      } else if (entry.isFile()) {
        results.push(fullPath);
      }
    }
  }
  return results.sort();
}

export function validateExtensionDir(extDir) {
  const errors = [];
  const manifestPath = path.join(extDir, "package.json");
  if (!fs.existsSync(manifestPath)) {
    return { manifest: null, errors: [`Missing package.json in ${extDir}`] };
  }

  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  } catch (err) {
    return { manifest: null, errors: [`Invalid JSON in ${manifestPath}: ${err.message}`] };
  }

  const requiredStrings = ["id", "name", "version", "description", "author", "license"];
  for (const field of requiredStrings) {
    if (typeof manifest[field] !== "string" || manifest[field].trim() === "") {
      errors.push(`Field "${field}" must be a non-empty string`);
    }
  }

  if (typeof manifest.id === "string" && !ID_RE.test(manifest.id)) {
    errors.push(`Invalid id "${manifest.id}" (expected kebab-case)`);
  }
  const dirName = path.basename(extDir);
  if (typeof manifest.id === "string" && manifest.id !== dirName) {
    errors.push(`Manifest id "${manifest.id}" does not match folder name "${dirName}"`);
  }
  if (typeof manifest.version === "string" && !SEMVER_RE.test(manifest.version)) {
    errors.push(`Invalid version "${manifest.version}" (expected semver)`);
  }

  if (!Array.isArray(manifest.platforms) || manifest.platforms.length === 0) {
    errors.push(`Field "platforms" must be a non-empty array`);
  } else {
    for (const p of manifest.platforms) {
      if (!VALID_PLATFORMS.has(p)) {
        errors.push(`Unsupported platform "${p}"`);
      }
    }
  }

  if (!Array.isArray(manifest.categories) || manifest.categories.length === 0) {
    errors.push(`Field "categories" must be a non-empty array`);
  }

  if (!Array.isArray(manifest.commands) || manifest.commands.length === 0) {
    errors.push(`Field "commands" must be a non-empty array`);
  } else {
    const seenCmds = new Set();
    for (const cmd of manifest.commands) {
      if (!cmd || typeof cmd !== "object") {
        errors.push("Command entry must be an object");
        continue;
      }
      if (typeof cmd.name !== "string" || cmd.name.trim() === "") {
        errors.push("Command name must be a non-empty string");
      } else if (seenCmds.has(cmd.name)) {
        errors.push(`Duplicate command name "${cmd.name}"`);
      } else {
        seenCmds.add(cmd.name);
      }
      if (typeof cmd.title !== "string" || cmd.title.trim() === "") {
        errors.push(`Command "${cmd.name ?? "?"}" title must be a non-empty string`);
      }
      if (!VALID_MODES.has(cmd.mode)) {
        errors.push(`Command "${cmd.name ?? "?"}" has invalid mode "${cmd.mode}"`);
      }
      if (typeof cmd.entry !== "string" || cmd.entry.trim() === "" || path.isAbsolute(cmd.entry)) {
        errors.push(`Command "${cmd.name ?? "?"}" entry must be a relative path`);
      } else {
        const entryPath = path.resolve(extDir, cmd.entry);
        if (!entryPath.startsWith(path.resolve(extDir) + path.sep)) {
          errors.push(`Command "${cmd.name}" entry escapes extension directory`);
        } else if (!fs.existsSync(entryPath) || !fs.statSync(entryPath).isFile()) {
          errors.push(`Command "${cmd.name}" entry file not found: ${cmd.entry}`);
        }
      }
    }
  }

  try {
    const files = walkFiles(extDir);
    let totalBytes = 0;
    for (const filePath of files) {
      const base = path.basename(filePath);
      if (SENSITIVE_NAME_RE.test(base)) {
        errors.push(`Sensitive file is not allowed: ${path.relative(extDir, filePath)}`);
      }
      const stat = fs.statSync(filePath);
      if (stat.size > MAX_FILE_BYTES) {
        errors.push(`File exceeds 5 MiB limit: ${path.relative(extDir, filePath)}`);
      }
      totalBytes += stat.size;
    }
    if (totalBytes > MAX_EXT_BYTES) {
      errors.push(`Extension exceeds 16 MiB total limit (${totalBytes} bytes)`);
    }
  } catch (err) {
    errors.push(err.message);
  }

  return { manifest, errors };
}

export function validateAllExtensions(extensionsRoot) {
  if (!fs.existsSync(extensionsRoot)) {
    return { manifests: [], errors: [`Extensions directory not found: ${extensionsRoot}`] };
  }
  const entries = fs
    .readdirSync(extensionsRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  const seenIds = new Set();
  const manifests = [];
  const errors = [];

  for (const name of entries) {
    const extDir = path.join(extensionsRoot, name);
    const res = validateExtensionDir(extDir);
    if (res.errors.length > 0) {
      for (const e of res.errors) {
        errors.push(`[${name}] ${e}`);
      }
      continue;
    }
    if (seenIds.has(res.manifest.id)) {
      errors.push(`[${name}] Duplicate extension id "${res.manifest.id}"`);
      continue;
    }
    seenIds.add(res.manifest.id);
    manifests.push({ dir: extDir, manifest: res.manifest });
  }

  return { manifests, errors };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = process.argv[2]
    ? path.resolve(process.argv[2])
    : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "extensions");
  const { manifests, errors } = validateAllExtensions(root);
  if (errors.length > 0) {
    for (const err of errors) {
      console.error(`ERROR: ${err}`);
    }
    process.exit(1);
  }
  console.log(`Validated ${manifests.length} extension(s) in ${root}`);
}
