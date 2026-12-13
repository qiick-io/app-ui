# AI-readable documentation (F55)

Every qiick product, package and marketing site must be easy for people and for
AI agents to understand: the same one-line description everywhere, an
[llms.txt](https://llmstxt.org/) map, Markdown that agents can fetch without
scraping HTML, structured product pages, and a robots.txt policy that allows
retrieval while refusing training crawls (Luca decision 2026-12-13).

This page is the full rule. The catalogue entry is **F55** in
[`standards/rules/conventions.md`](../standards/rules/conventions.md).

## What every package and product ships

1. **`/llms.txt`** at the documentation or site root ([llms.txt v2.1](https://llmstxt.org/)):
   an H1 name, a one-line blockquote summary (the same sentence as the README),
   then H2 sections with links to the Markdown pages agents should read first.
2. **Markdown alternates** for every documentation HTML page: the same URL with
   `.md` appended (or `index.md` for a directory URL), advertised with
   `rel="alternate" type="text/markdown"` (HTML link or `Link` header) per
   llms.txt.org.
3. **One-line description and names** identical in the README opening sentence,
   the Packagist / npm short description, and the GitHub repository description.
   Product and package display names stay stable across those surfaces.
4. **Context7:** every published Composer package is listed on
   [Context7](https://context7.com/) so coding agents can pull version-specific
   docs (`use context7`).

## What every marketing or docs site ships

In addition to the above:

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
   is named). FAQ blocks also emit [`FAQPage`](https://schema.org/FAQPage).
4. **`robots.txt`** with the crawler policy below.

## Crawler policy (decision 2026-12-13)

**Allow** AI retrieval and answer crawlers (search indexes and user-triggered
fetchers). **Block** training crawlers and training-control tokens.

User-agent tokens were verified against each vendor's official page on
2026-12-13. Re-check those pages before changing the lists.

### Allow (retrieval / search / user-triggered fetch)

| Token              | Role                                   | Official docs                                                                                                                                      |
| ------------------ | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `OAI-SearchBot`    | ChatGPT search index                   | [OpenAI crawlers](https://developers.openai.com/api/docs/bots)                                                                                     |
| `ChatGPT-User`     | User-triggered fetch in ChatGPT        | same                                                                                                                                               |
| `Claude-SearchBot` | Claude search index                    | [Anthropic crawler help](https://support.anthropic.com/en/articles/8896518-does-anthropic-crawl-the-web-and-how-can-site-owners-block-the-crawler) |
| `Claude-User`      | User-triggered fetch in Claude         | same                                                                                                                                               |
| `PerplexityBot`    | Perplexity search index                | [Perplexity crawlers](https://docs.perplexity.ai/docs/resources/perplexity-crawlers)                                                               |
| `Perplexity-User`  | User-triggered fetch in Perplexity     | same                                                                                                                                               |
| `Applebot`         | Apple search (Spotlight, Siri, Safari) | [About Applebot](https://support.apple.com/en-us/119829)                                                                                           |
| `Googlebot`        | Google Search                          | [Google common crawlers](https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers)                                     |

User-triggered agents (`ChatGPT-User`, `Claude-User`, `Perplexity-User`) may
ignore robots.txt; naming them with `Allow: /` still documents intent and helps
operators who mirror the file into edge rules.

### Block (training / training-control)

| Token               | Role                                                   | Official docs                                                                                                                                      |
| ------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GPTBot`            | OpenAI foundation-model training crawl                 | [OpenAI crawlers](https://developers.openai.com/api/docs/bots)                                                                                     |
| `ClaudeBot`         | Anthropic training crawl                               | [Anthropic crawler help](https://support.anthropic.com/en/articles/8896518-does-anthropic-crawl-the-web-and-how-can-site-owners-block-the-crawler) |
| `CCBot`             | Common Crawl open web corpus                           | [Common Crawl FAQ](https://commoncrawl.org/faq/)                                                                                                   |
| `Google-Extended`   | robots.txt control for Gemini training / grounding     | [Google-Extended](https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers#google-extended)                            |
| `Applebot-Extended` | robots.txt control for Apple foundation-model training | [About Applebot](https://support.apple.com/en-us/119829)                                                                                           |

`Google-Extended` and `Applebot-Extended` are control tokens (they may not send
a distinct HTTP User-Agent). Disallowing them opts the site out of those
vendors' generative training use of crawled content; search inclusion continues
through `Googlebot` / `Applebot`.

### Example `robots.txt` fragment

```txt
# Retrieval / answer (allow)
User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: Claude-SearchBot
Allow: /

User-agent: Claude-User
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Perplexity-User
Allow: /

User-agent: Applebot
Allow: /

# Training / training-control (block)
User-agent: GPTBot
Disallow: /

User-agent: ClaudeBot
Disallow: /

User-agent: CCBot
Disallow: /

User-agent: Google-Extended
Disallow: /

User-agent: Applebot-Extended
Disallow: /
```

Keep a separate `User-agent: *` group for ordinary site rules (sitemaps,
disallowed private paths). Do not rely on `*` alone to block training bots:
name each training token.

A checked-in starting point lives at
[`standards/templates/robots-ai-crawlers.txt`](../standards/templates/robots-ai-crawlers.txt).

## Checked by

F55 in `standards/scripts/check-conventions.mjs` (repos with a `conventions`
object):

- `llms.txt` exists at the repository root (packages and products).
- When `robots.txt` or `public/robots.txt` exists, every **block** token has a
  group with `Disallow: /`, and no **allow** token has `Disallow: /`.
- When that robots file exists (a public site), `llms-full.txt` or
  `public/llms-full.txt` exists as well.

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
