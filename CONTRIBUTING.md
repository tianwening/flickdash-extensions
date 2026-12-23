# Contributing Extensions

1. Create a folder under `extensions/<id>/` using a lowercase kebab-case ID (`^[a-z0-9][a-z0-9-]*$`).
2. Provide a `package.json` following [docs/REGISTRY_SCHEMA.md](docs/REGISTRY_SCHEMA.md).
3. Ship precompiled CommonJS entry files referenced by `commands[].entry`.
4. Do **not** include secrets, `.env` files, private keys, `node_modules`, or files exceeding the size limit.
5. Run validation, build, and tests before opening a pull request:

```bash
node scripts/validate-extensions.mjs
node scripts/build-registry.mjs
node --test scripts/extensions.test.mjs
```
