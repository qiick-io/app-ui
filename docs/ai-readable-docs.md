# AI-readable documentation (F55)

Every qiick product, package and marketing site must be easy for people and for
AI agents to understand: the same one-line description everywhere, an
[llms.txt](https://llmstxt.org/) map, Markdown that agents can fetch without
scraping HTML, structured product pages, and a robots.txt policy that allows
retrieval while refusing training crawls (decision 2026-12-13).

This page is the full rule. The catalogue entry is **F55** in
[`standards/rules/conventions.md`](../standards/rules/conventions.md).

## What every package and product ships

1. **`/llms.txt`** at the documentation or site root ([llms.txt v2.1](https://llmstxt.org/)):
   an H1 name, a one-line blockquote summary (the same sentence as the README),
   then H2 sections with links to the Markdown pages agents should read first.
2. **Markdown alternates** for every documentation HTML page: the same URL with
   `.md` appended (or `index.md` for a directory URL), advertised with
   `rel="alternate" type="text/markdown"` (HTML link or `Link` header) per
   [llmstxt.org](https://llmstxt.org/).
3. **One-line description and names** identical in the README opening sentence,
   the Packagist / npm short description, and the GitHub repository description.
   Product and package display names stay stable across those surfaces.
4. **Context7:** every published Composer package is listed on
   [Context7](https://context7.com/) so coding agents can pull version-specific
   docs (`use context7`).

## What every marketing or docs site ships

In addition to the above, a repo that sets `"site": true` inside its
`qiick-standards.json` `conventions` object (a public marketing or docs site,
not a product's Laravel `public/robots.txt`):

1. **`/llms-full.txt`**: a single Markdown file that concatenates the site's
   public content (or the docs the site owns) so an agent can load one file when
   the curated `llms.txt` is not enough. Generate it from the same source as the
   HTML pages; do not hand-maintain a second copy.
2. **Product page sections** (human and agent readable, in the page or clearly
   linked from it):
    - what it is
    - who it is for, and who it is not for
    - alternatives and comparison
    - install
    - FAQ
3. **schema.org** JSON-LD on product pages: at least
   [`SoftwareApplication`](https://schema.org/SoftwareApplication) (and
   [`SoftwareSourceCode`](https://schema.org/SoftwareSourceCode) when the repo
   is named). Emit [`FAQPage`](https://schema.org/FAQPage) only on pages that
   actually render an FAQ.
4. **`robots.txt`** with the crawler policy below.

## Crawler policy (decision 2026-12-13)

**Allow** AI retrieval and answer crawlers (search indexes and user-triggered
fetchers). **Block** training crawlers and training-control tokens.

User-agent tokens were verified against each vendor's official page on
2026-12-13. Re-check those pages before changing the lists.

Under [RFC 9309](https://www.rfc-editor.org/rfc/rfc9309.html), a named
`User-agent` group **replaces** the `User-agent: *` group for that crawler. Do
**not** add empty `Allow: /` groups for retrieval bots that already match `*`:
those named groups would drop the site's path `Disallow` lines (for example
`/search-index/`). Either leave retrieval bots on `*` or repeat every site
`Disallow` inside each named group.

### Allow (retrieval / search / user-triggered fetch)

These tokens ride on `User-agent: *` unless the site needs a stricter named
rule. Do not `Disallow: /` them, and do not put `Disallow: /` on `*`.

| Token              | Role                                            | Official docs                                                                                                                                                                 |
| ------------------ | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `OAI-SearchBot`    | ChatGPT search index                            | [OpenAI crawlers](https://developers.openai.com/api/docs/bots)                                                                                                                |
| `ChatGPT-User`     | User-triggered fetch in ChatGPT                 | same                                                                                                                                                                          |
| `Claude-SearchBot` | Claude search index                             | [Anthropic crawlers](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler)                         |
| `Claude-User`      | User-triggered fetch in Claude                  | same                                                                                                                                                                          |
| `Claude-Agent`     | Anthropic-hosted browser driven for a user task | [Anthropic-hosted browsers](https://support.claude.com/en/articles/18234133-how-do-anthropic-hosted-browsers-identify-themselves-when-they-browse-the-web-on-a-user-s-behalf) |
| `PerplexityBot`    | Perplexity search index                         | [Perplexity crawlers](https://docs.perplexity.ai/docs/resources/perplexity-crawlers)                                                                                          |
| `Perplexity-User`  | User-triggered fetch in Perplexity              | same                                                                                                                                                                          |
| `Applebot`         | Apple search (Spotlight, Siri, Safari)          | [About Applebot](https://support.apple.com/en-us/119829)                                                                                                                      |
| `Googlebot`        | Google Search                                   | [Google common crawlers](https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers)                                                                |

`Claude-Agent` is documented as agentic browser use at a user's direction; Anthropic
manages it separately from its robots list. It is still a retrieval surface: do
not block the whole site for it in robots.txt.

### Block (training / training-control)

| Token               | Role                                                   | Official docs                                                                                                                                         |
| ------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GPTBot`            | OpenAI foundation-model training crawl                 | [OpenAI crawlers](https://developers.openai.com/api/docs/bots)                                                                                        |
| `ClaudeBot`         | Anthropic training crawl                               | [Anthropic crawlers](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler) |
| `CCBot`             | Common Crawl open web corpus                           | [Common Crawl FAQ](https://commoncrawl.org/faq/)                                                                                                      |
| `Applebot-Extended` | robots.txt control for Apple foundation-model training | [About Applebot](https://support.apple.com/en-us/119829)                                                                                              |

`Applebot-Extended` is a control token (it may not send a distinct HTTP
User-Agent). Search inclusion continues through `Applebot`.

### `Google-Extended` (allowed until a training-only control exists)

`Google-Extended` is Google's robots.txt product token for Gemini **training**
and non-Search **grounding**
([Google-Extended](https://developers.google.com/crawling/docs/google-extended)).
Disallowing it opts the site out of both. The maintainer decided on **2026-12-13**
to **leave `Google-Extended` allowed** (no named `Disallow` group) so Gemini
grounding stays available, accepting training use until Google ships a
training-only preference.

**Revisit in early 2027:** Google intends to support the shared machine-readable
training preference signal `User-agent: __usage_ai-training` then. When that
ships, add a named group that blocks training only and keep grounding allowed.
Until then, do not add `User-agent: Google-Extended` / `Disallow: /`.

### Example `robots.txt` fragment

```txt
User-agent: *
Allow: /
Disallow: /search-index/

# Training / training-control (block). Named groups replace * (RFC 9309).
# Google-Extended: leave allowed (grounding); revisit __usage_ai-training in 2027.
User-agent: GPTBot
Disallow: /

User-agent: ClaudeBot
Disallow: /

User-agent: CCBot
Disallow: /

User-agent: Applebot-Extended
Disallow: /
```

Do not rely on `*` alone to block training bots: name each training token.

A checked-in starting point lives at
[`standards/templates/robots-ai-crawlers.txt`](../standards/templates/robots-ai-crawlers.txt).

## Checked by

F55 in `standards/scripts/check-conventions.mjs` (repos with a `conventions`
object):

- `llms.txt` exists at the repository root (packages and products).
- When `conventions.site` is `true` (a public marketing or docs site):
    - `robots.txt` or `public/robots.txt` exists;
    - every **block** token has a named group with `Disallow: /`;
    - no **allow** token has `Disallow: /`, and `User-agent: *` must not
      `Disallow: /`;
    - `llms-full.txt` or `public/llms-full.txt` exists.
- A product Laravel app that only has the framework's `public/robots.txt` must
  **not** set `conventions.site`, so the robots / `llms-full` checks stay off.

Markdown alternates, schema.org, Context7 registration and one-line description
parity are reviewed in the PR that adopts F55; they are not part of the cheap
static check.

## Why

Agents already fetch product sites and package docs to answer install and
comparison questions. Without `llms.txt`, Markdown alternates and a clear
crawler split, they either scrape noisy HTML, miss the product, or train on
content the maintainer did not intend to contribute. The 2026-12-13 decision
keeps qiick discoverable in AI answers while refusing foundation-model training
crawls.
