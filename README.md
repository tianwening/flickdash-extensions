# Flickdash Extensions

Official extension repository and Store registry index for [Flickdash](https://github.com/tianwening/flickdash).

## Relationship with `flickdash`

- This repository is **soft-linked** with the desktop client (`flickdash`): it maintains its own independent Git history (no submodule).
- The Flickdash client reads `registry.json` from this repository (default URL: `https://raw.githubusercontent.com/tianwening/flickdash-extensions/main/registry.json`, overridable by the user).
- See [docs/REGISTRY_SCHEMA.md](docs/REGISTRY_SCHEMA.md) for the v1 registry and extension manifest specification.

## Layout

- `extensions/<id>/` — Precompiled extensions with `package.json` and entry files.
- `scripts/validate-extensions.mjs` — Validates manifests, IDs, versions, platforms, entry files, sensitive filenames, and size limits.
- `scripts/build-registry.mjs` — Deterministically packages `dist/archives/<id>-<version>.zip`, computes `sha256` and `sizeBytes`, and generates `dist/registry.json`.
- `scripts/extensions.test.mjs` — Self-tests covering validation failures and successful deterministic builds using temporary fixtures.
- `.github/workflows/ci.yml` — Runs validation, tests, and registry build on PRs and pushes to `main`.

## Commands

```bash
node scripts/validate-extensions.mjs
node scripts/build-registry.mjs
node --test scripts/extensions.test.mjs
```
