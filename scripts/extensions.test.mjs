import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { validateAllExtensions } from "./validate-extensions.mjs";
import { buildRegistry, createDeterministicZip } from "./build-registry.mjs";

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "fd-ext-test-"));
}

test("validateAllExtensions rejects missing entry file and sensitive files", () => {
  const root = makeTempDir();
  const extDir = path.join(root, "bad-ext");
  fs.mkdirSync(extDir, { recursive: true });
  fs.writeFileSync(
    path.join(extDir, "package.json"),
    JSON.stringify({
      id: "bad-ext",
      name: "Bad Ext",
      version: "1.0.0",
      description: "Test",
      author: "Tester",
      platforms: ["macos"],
      categories: ["Utilities"],
      license: "MIT",
      commands: [{ name: "run", title: "Run", mode: "no-view", entry: "dist/missing.js" }],
    }),
  );
  fs.writeFileSync(path.join(extDir, ".env"), "SECRET=1\n");

  const res = validateAllExtensions(root);
  assert.ok(res.errors.length >= 2);
  assert.ok(res.errors.some((e) => e.includes("entry file not found")));
  assert.ok(res.errors.some((e) => e.includes("Sensitive file")));
});

test("buildRegistry produces deterministic zip and valid registry.json v1", () => {
  const root = makeTempDir();
  const extDir = path.join(root, "extensions", "sample-ext");
  fs.mkdirSync(path.join(extDir, "dist"), { recursive: true });
  fs.writeFileSync(path.join(extDir, "dist", "main.js"), "module.exports = () => 'ok';\n");
  fs.writeFileSync(
    path.join(extDir, "package.json"),
    JSON.stringify({
      id: "sample-ext",
      name: "Sample Ext",
      version: "0.2.0",
      description: "A sample",
      author: "Tester",
      platforms: ["macos", "windows"],
      categories: ["Utilities"],
      license: "MIT",
      commands: [{ name: "main", title: "Main", mode: "no-view", entry: "dist/main.js" }],
    }),
  );

  const zip1 = createDeterministicZip(extDir);
  const zip2 = createDeterministicZip(extDir);
  assert.deepEqual(zip1, zip2);

  const outDir = path.join(root, "dist");
  const { registry } = buildRegistry({
    extensionsRoot: path.join(root, "extensions"),
    outDir,
    updatedAt: "2026-12-23T00:00:00.000Z",
  });
  assert.equal(registry.schemaVersion, 1);
  assert.equal(registry.extensions.length, 1);
  assert.equal(registry.extensions[0].id, "sample-ext");
  assert.equal(registry.extensions[0].sha256.length, 64);
  assert.equal(registry.extensions[0].sizeBytes, zip1.length);
});
