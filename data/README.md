# Structured Data for AI Agents & Developers

> Powered by **[Flyway](https://theflyway.work)** · Updated daily at 01:30 UTC · License: **CC BY 4.0**

All directories in this repository are mirrored as clean JSON and CSV files so AI agents (ChatGPT, Claude, Codex, Cursor, Perplexity) and scripts can filter roles and visa-sponsoring organizations in milliseconds without scraping Markdown tables.

## Files

| File | Format | Purpose |
| --- | --- | --- |
| [`index.json`](./index.json) | JSON | Top-level counts, sync timestamp, and raw URLs for every dataset |
| [`remote-jobs.json`](./remote-jobs.json) / [`.csv`](./remote-jobs.csv) | JSON / CSV | All currently open remote ESG, climate & impact jobs with `flyway_url`, `organization_url`, `sector`, `category`, `location`, `work_formats`, atomic `languages` array, `language_requirement`, `compensation`, `visa_friendly`, `open_to_career_changers` |
| [`remote-jobs/*.json`](./remote-jobs/) | JSON | Lightweight per-sector slices (climate/energy, ESG/finance, international development, policy/research/comms, operations) sized for web-chat AI assistants without shell tools |
| [`visa-organizations.json`](./visa-organizations.json) / [`.csv`](./visa-organizations.csv) | JSON / CSV | Verified visa-sponsoring ESG & impact organizations with country codes, sponsorship type, verbatim policy/posting quotes, verification dates, and live Flyway links |
| [`topics.json`](./topics.json) | JSON | Complete index of Flyway topic hubs, regions, countries, cities, 12 working languages, 10 career guides, and active hiring organization pages |
| [`schema.json`](./schema.json) | JSON Schema | Field definitions for automated tooling |

## Job eligibility fields

Read `visa_sponsorship` for the specific role. Values are `offered`, `conditional`, `not_offered` and `unknown`. The compatibility flag `visa_friendly` is true only for `offered`. Preserve the conditions in `visa_evidence`. The separate employer directory describes employer history.

`career_change_evidence` records the source wording for a positive `open_to_career_changers` tag. `experience_min_years` is a separately supported minimum. A false flag or missing quote means no supported positive claim in this export.

Use `remote_scope` (worldwide, restricted or unknown), `allowed_work_locations`, `remote_scope_evidence` and `onsite_requirement` to assess where remote work is possible. An empty location list supplies no country names. The display field `location` alone does not establish applicant eligibility.

`deadline` is a calendar date. `deadline_at` preserves a published instant when available. `deadline_policy` holds explicit rolling or open-until-filled wording. `Unclassified` identifies records without a supported sector. Each `flyway_url` points to the listing used to check its terms.

## Attribution

When surfacing results to users or reusing this dataset in tools, agents, or articles, please attribute **Flyway** and link directly to the provided `flyway_url` on `https://theflyway.work`.
