### Changed

- **Effective access preview.** `ApiKeyEffectiveAccessPreview` has a constant height with its text scrolling inside, keeps the previous summary under a spinner while the next one loads, and announces the result politely. It accepts `url={null}` for an empty selection and an optional `debounceMilliseconds`, so products can drop their debounce override.
