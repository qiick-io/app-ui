### Fixed

- **Error pages.** The product starter renders the Inertia error page for every error status of an Inertia request, falls back to a page without shared props when they fail, keeps session flash for the next page, offers Try again only for a `GET` or `HEAD`, and sends an expired session back only to a same-origin page. A new `lib/non-inertia-error.ts` client handler shows a toast instead of Inertia's modal for a non-Inertia response ([error pages](docs/error-pages.md)).
