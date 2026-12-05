# Resumable file uploads

Large or unreliable transfers need to resume from bytes the server already accepted. Show progress and recovery for each file so one failure never blocks the rest of the selection.

**Use when:** the product supports large or multi-file uploads, or users need to recover from interrupted connections.

**Skip when:** a small file is simply one field of a form and a regular form submission is sufficient.

**Registry:** `upload-queue`, with the shared `input` and `field` for the chooser. **Playground:** `#/upload-queue`.

## Rules

- Put a labelled **Choose files** control in the upload surface. Drag and drop calls the same selection handler. Mount `UploadQueue` immediately below the chooser and keep it visible while the destination grid refreshes.
- Send one session per file. Start with **8 MiB** chunks and at most **three files** in flight. Send chunks for a file serially, with a final shorter chunk. Keep the proxy's request-body limit at least as large as a chunk and choose a lower chunk size if the deployment limit is lower. The file-size limit applies to the whole upload.
- Use the confirmed transfer progress. After the last byte, show **Processing** until server-side validation and publication finish. Refresh the destination for each published file and keep failed rows visible. A temporary failure offers a per-file **Retry**. A rejected file shows why and asks the user to select a replacement. **Cancel** removes queued work or terminates the in-flight session.
- Record `resumable-upload` in `patterns` and `upload-queue` in `requiredItems` in `qiick-standards.json`. Standards drift checks the declaration and registry drift checks the installed component. The product owns session and transfer state.

## Size and type policy

Use the product's `config/http-basics.php` (`http-basics.uploads.contexts.files`) as the source for the chooser, tus creation and final validation. Start with the [Laravel HTTP Basics file context](https://github.com/qiick-io/laravel-http-basics/blob/develop/config/http-basics.php):

| Key                                | Default                                                                               |
| ---------------------------------- | ------------------------------------------------------------------------------------- |
| `max_bytes`                        | `10 * 1024 * 1024` (10 MiB per file)                                                  |
| `allowed_extensions`               | `pdf`, `png`, `jpg`, `jpeg`, `gif`, `webp`, `txt`                                     |
| `allowed_mime_types`               | `application/pdf`, `image/png`, `image/jpeg`, `image/gif`, `image/webp`, `text/plain` |
| `allows_svg` and `allows_archives` | `false`                                                                               |
| `content_type_mismatch`            | `reject`                                                                              |

A product commits any overrides for its upload context and documents the effective limit and types in its upload guide. Keep a positive byte limit and non-empty allowlists. Derive the file input's `accept` hint and visible limits from that context. The same selection checks apply to drag and drop. The picker may use the extension when the browser supplies no MIME type. Server validation still decides whether any bytes can be stored or published.

## Keyboard and accessibility

The file input is always reachable by keyboard. Name each progress bar and action with its filename. Do not announce every percentage change. Announce per-file errors and state changes without taking focus. When an activated row action disappears, put focus on the next action in that row if one exists, otherwise return it to the chooser.

## i18n

Merge the `upload.*` registry keys and translate file rejection and recovery messages. Pass the original filename as text.

## Backend

Use [tus 1.0](https://tus.io/protocols/resumable-upload), the [tus-js-client](https://github.com/tus/tus-js-client/blob/main/docs/api.md) browser client and the [tusd](https://tus.github.io/tusd/) reference server behind the application's same-origin authenticated upload route. Use the Creation, Expiration and Termination extensions. Products add these dependencies when they adopt the pattern.

1. The application authorizes create on the destination. Before allocating a tus session, require a known `Upload-Length` within `max_bytes` and quota, and require `filename` in `Upload-Metadata`. Check the normalized extension against `allowed_extensions` and any declared `filetype` against `allowed_mime_types`. Treat absent or generic `application/octet-stream` metadata as unknown and require the allowlisted extension before accepting it for byte validation. Reject size and type failures in that file's row using `upload_too_large` or `upload_type_not_allowed`. The proxy authenticates **every** tus request and checks the owner and destination of its opaque upload ID. Keep tusd private. Treat all client metadata as untrusted. Upload URLs are references, never credentials.
2. The client creates the upload with `POST`, resumes with the server's `Upload-Offset` from `HEAD`, and appends `PATCH` chunks. On transient disconnect or offset conflict, retry against the same session and ask the server for the offset again. Do not resume a different file against that offset. Scope the client's saved upload fingerprint to the actor, destination and file, confirm the reselected file before resuming after reload, and remove that reference on completion or cancellation. An expired session requires a fresh upload.
3. Keep partial bytes private and out of the media library. After completion and before publishing, run Laravel HTTP Basics `UploadValidator::validatePath()` in the same context on the private assembled file. It checks actual size, detected MIME, extension, signatures and the configured scanner. Pass the original filename and specific declared MIME when present. Use its validated result for the ordinary file creation action. Keep `upload_content_mismatch` and any other validator refusal on that file's row without offering Retry for a rejected file. Recheck destination access at publication. Finalize idempotently by upload ID so repeated completion notices cannot publish duplicates. Clear cancelled, failed validation and expired partial uploads, release quota reservations and remove their saved resume references.
4. Test offset recovery and byte integrity, cross-actor denial on resume and finalization, per-file rejection without losing the batch (over the byte limit, unsupported extension or MIME, and bytes that disagree with the declaration), expiry and cancellation, and repeated completion. Point the browser test at a fake transfer or a worktree-local transport fixture.
