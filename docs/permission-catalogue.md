# Permission and API scope catalogue

Put product abilities in `app/Enums/PermissionEnum.php` as `can-<verb>-<resource>`. Put published API scopes in `app/Enums/ApiKeyScopeEnum.php` as `<resource>:read` or `<resource>:write`. Both are string-backed enums. Use plural kebab-case resource names for records, with the established name for a surface such as `mcp`. Keep released values stable and document any product-specific resources alongside the product's API.

| Resource                                   | Product permissions for new features                                                               | API scopes when exposed                 |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Users                                      | `can-show-users`, `can-create-users`, `can-edit-users`, `can-delete-users`                         | `users:read`, `users:write`             |
| Audit log                                  | `can-show-activity-logs`                                                                           | `audit-logs:read`                       |
| Collections and their items                | `can-show-collections`, `can-create-collections`, `can-edit-collections`, `can-delete-collections` | `collections:read`, `collections:write` |
| Files and their folders, variants and tags | `can-show-files`, `can-create-files`, `can-edit-files`, `can-delete-files`                         | `files:read`, `files:write`             |
| Webhook endpoints and delivery summaries   | `can-show-webhooks`, `can-manage-webhooks`                                                         | `webhooks:read`                         |
| External MCP server                        | `can-manage-mcp` to configure the server; each tool checks its own resource policy                 | `mcp:read`, `mcp:write`                 |

Use `show` for listing and viewing records, `create` and `edit` for their respective writes, and `delete`, `restore` or `force-delete` where each operation is available. Use `manage` for a cohesive administrative capability granted as a unit. Declare a separate permission when the product must delegate the operation independently.

For a media library, start with `files` as the resource. Listing a folder or showing a variant requires file read access. Uploading checks `can-create-files`, moving or tagging checks `can-edit-files`, and deletion checks `can-delete-files`. Each still checks access to the actual object and destination. Introduce a separate resource only if it has separately delegated ownership or an independent public API.

## Granting and using scopes

1. Define each exposed level in the product enum. For example, `FilesRead = 'files:read'` and `FilesWrite = 'files:write'`; the corresponding permission cases are `CanShowFiles`, `CanCreateFiles`, `CanEditFiles` and `CanDeleteFiles`.
2. Explicitly map each scope to its grantor requirements in one place, such as `ApiKeyScopeEnum::requiredCreatorPermissions()`. If the file API exposes read, upload and edit, the write mapping includes show, create and edit; if it also exposes deletion, include delete. Apply the same mapping at key issuance and OAuth consent. `write` implies `read` for that resource, so a write grant includes the read permission requirement.
3. Use the same authenticated actor, scope check and resource policy at request time. Recheck the owner's current permissions and the object's perimeter. An `mcp:read` or `mcp:write` scope opens the MCP surface up to that level; it grants no additional resource permission.
4. Evaluate role permissions through [the effective-permission resolver](roles-and-permissions.md#resolver-and-formrequest). Parse stored scopes through [the API key contract](api-keys.md#permission-vocabulary). Test that a read key cannot write, that a write key can read the same resource, and that crossing the owner's grant or organisation fails.
