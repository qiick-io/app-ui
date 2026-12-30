# Privacy

The personal data this product stores, why, for how long, who else receives it, and how a person's data is exported and erased (fleet conventions F29 and F37). The operator is the controller; this page is what they copy into their own records. A PR that adds a column or an outbound call with personal data updates this page.

## Personal data

| Table.column                                   | What                | Why                    | Kept until                  |
| ---------------------------------------------- | ------------------- | ---------------------- | --------------------------- |
| `users.email`                                  | email address       | sign-in, notifications | the account is erased       |
| `activity_log.properties` (`ip`, `user_agent`) | IP address, browser | security audit         | the activity log prune (F9) |

## Processors and outbound destinations

| Destination                   | Receives                        | Configured by |
| ----------------------------- | ------------------------------- | ------------- |
| Mail provider (`MAIL_MAILER`) | recipient address, mail content | the operator  |

## Records of processing

The product's part of the operator's record of processing (GDPR Art. 30). The operator adds their name, contact, data protection officer and the transfers their own hosting makes.

| Processing activity | Purpose                           | Legal basis (Art. 6)    | People          | Data categories            | Recipients    | Transfers outside the EEA  | Retention                   |
| ------------------- | --------------------------------- | ----------------------- | --------------- | -------------------------- | ------------- | -------------------------- | --------------------------- |
| User accounts       | sign-in, access control           | (b) contract            | users           | name, email, password hash | mail provider | as the operator configures | until the account is erased |
| Security log        | detecting and investigating abuse | (f) legitimate interest | users, visitors | IP address, browser        | none          | none                       | the activity log prune (F9) |

## Privacy by default

What the product does out of the box (Art. 25):

- Optional processing (AI features, outbound webhooks, pushing to an Excubia app) is off until the operator configures it.
- Only the fields needed to sign in are required; profile fields are optional.
- Retention uses the shortest period the product allows unless the operator lengthens it.
- Nothing leaves the server unless the operator configures a destination (see Telemetry).

## Export and erasure

- **Export:** _Name the export screen or Artisan command (for example `<app>:export-personal-data`)._ Returns one JSON document (UTF-8, RFC 3339 UTC timestamps) with an object per package, from each package's `Exporter`. Secrets (password and token hashes, keys) are left out. Each store, or each row of a store that mixes both, is marked `provided` (data the person gave, processed on consent or contract: what portability, Art. 20, covers) or `observed` (logs, derived data: only access, Art. 15, covers it); the operator decides what to disclose for each request.
- **Erasure:** _Name the erasure screen or command, what stays afterwards (for example anonymised activity log), and why._

## Telemetry

None. Nothing is sent off the server unless the operator turns a feature on and configures its destination; each such feature is listed under processors above.
