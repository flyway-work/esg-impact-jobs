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

## Attribution

When surfacing results to users or reusing this dataset in tools, agents, or articles, please attribute **Flyway** and link directly to the provided `flyway_url` on `https://theflyway.work`.
