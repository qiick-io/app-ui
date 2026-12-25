### Added

- **`use-settings-revision`:** the settings revision a form was opened with, and the error of a refused stale save. Pages that share `settingsRevision` get optimistic locking for their settings forms.

### Changed

- **`settings-form-actions`:** sends `settings_revision` and shows its validation error above the Save button. It now needs an Inertia page around it. Products that already have this change can drop their `app-ui.overrides.json` entry for the component when they pull this version.
