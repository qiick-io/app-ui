### Added

- **API key permissions.** `ApiKeyScopePicker` reports the Set all to preset on change, and a resource row can show optional FieldHelp when `help` and `helpLabel` are both set. `ApiKeyForm` forwards those scope changes through optional `onScopesChange`. Products configure the shared form and picker; they do not fork them.
