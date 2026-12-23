# Registry Schema (v1)

This document defines the v1 format for `registry.json` and per-extension `package.json` manifests consumed by Flickdash.

## `registry.json` (v1)

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `schemaVersion` | `number` | Yes | Must be `1`. |
| `updatedAt` | `string` | Yes | ISO-8601 UTC timestamp. |
| `extensions` | `ExtensionEntry[]` | Yes | Sorted list of published extensions. |

### `ExtensionEntry`

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | `string` | Yes | Unique lowercase kebab-case identifier (`^[a-z0-9][a-z0-9-]*$`). |
| `name` | `string` | Yes | Display name. |
| `version` | `string` | Yes | Semver version (`major.minor.patch`). |
| `description` | `string` | Yes | Short description. |
| `author` | `string` | Yes | Author or maintainer name. |
| `platforms` | `("macos" \| "windows")[]` | Yes | Supported platforms (non-empty). |
| `categories` | `string[]` | Yes | Discovery categories (non-empty). |
| `license` | `string` | Yes | SPDX license identifier (e.g. `MIT`). |
| `archiveUrl` | `string` | Yes | HTTPS URL pointing to the extension `.zip` archive. |
| `sha256` | `string` | Yes | Lowercase 64-char hex SHA-256 digest of the archive. |
| `sizeBytes` | `number` | Yes | Exact byte size of the archive. |
| `commands` | `CommandEntry[]` | Yes | Non-empty list of commands exposed by the extension. |

### `CommandEntry`

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `name` | `string` | Yes | Command identifier unique within the extension. |
| `title` | `string` | Yes | User-facing command title. |
| `mode` | `"view" \| "no-view"` | Yes | Command execution mode. |
| `entry` | `string` | Yes | Relative path to the precompiled CommonJS entry file. |

## Limits & Safety Rules

- No sensitive files (`.env`, `.pem`, `.key`, `id_rsa`, `credentials.json`, etc.).
- Single file limit: 5 MiB. Total extension directory limit: 16 MiB.
- `archiveUrl` must use `https://` and belong to the client's allowed host list.
