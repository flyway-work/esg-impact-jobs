<div align="center">

<a href="https://theflyway.work">
  <img src="./assets/flyway-logo.png" alt="Flyway Logo" width="84" height="84" />
</a>

# ESG, Climate & Impact Remote Jobs + Visa-Sponsoring Organizations

**A daily-updated, open directory of active remote ESG, climate, sustainability, and social-impact jobs — plus verified visa-sponsoring organizations with verbatim evidence.**  
*Built for both job seekers and AI agents. Powered by [**Flyway**](https://theflyway.work) (totally free).*

[![Website](https://img.shields.io/badge/Website-theflyway.work-159F5B?style=flat-square)](https://theflyway.work)
[![Last Updated](https://img.shields.io/badge/Last_Updated-2026--12--12-2b60c7?style=flat-square)](https://theflyway.work/explore)
[![Open Remote Jobs](https://img.shields.io/badge/Open_Remote_Jobs-721-159F5B?style=flat-square)](./remote-jobs/README.md)
[![Visa-Sponsoring Orgs](https://img.shields.io/badge/Visa_Friendly_Orgs-214-6b45a0?style=flat-square)](./visa-sponsoring-organizations/README.md)
[![Languages](https://img.shields.io/badge/Working_Languages-12-48627f?style=flat-square)](./topics/regions-languages-and-guides.md)
[![License: CC BY 4.0](https://img.shields.io/badge/Data_License-CC_BY_4.0-555555?style=flat-square)](./LICENSE)

[Explore Live Jobs on Flyway](https://theflyway.work/explore) · [Visa-Friendly Jobs](https://theflyway.work/topics/visa-friendly) · [Open to Career Changers](https://theflyway.work/explore?career_changers=yes) · [Use with AI Agents](#search-this-directory-with-an-ai-agent) · [Structured JSON/CSV](./data/README.md)

</div>

---

## What's Inside

This repository is automatically synced **every day** from [**Flyway**](https://theflyway.work) — a totally free job board covering full-time, remote, part-time, contract, and short-term opportunities in **climate, ESG, sustainability, biodiversity, global health, and international development**. Expired listings drop off automatically so every link stays live.

| Folder | What You'll Find | Current Snapshot (2026-12-12) |
| --- | --- | --- |
| [**`topics/`**](./topics/README.md) | Curated topic hubs, world regions, 54+ countries, 12 working languages & 10 career guides | **72** topics |
| [**`remote-jobs/`**](./remote-jobs/README.md) | All currently open remote ESG, climate & impact roles organized by sector (links to live Flyway pages) | **721** open remote jobs · 29 visa-friendly (1 offered, 28 conditional) |
| [**`visa-sponsoring-organizations/`**](./visa-sponsoring-organizations/README.md) | Verified ESG & impact employers offering visa sponsorship or work-permit assistance, with verbatim quotes | **214** visa-friendly orgs (110 with policy/job quotes) |
| [**`data/`**](./data/README.md) | Clean JSON & CSV datasets + schema specifically structured for AI agents & scripts | `remote-jobs.json`, `visa-organizations.json`, `topics.json` |

---

## Search This Directory with an AI Agent

**We actively encourage using AI agents** (ChatGPT, Claude, Codex, Cursor, Perplexity, or local CLI agents) to search and filter this repository in seconds instead of reading hundreds of rows manually.

### Direct Raw Data URLs for Agents

- **Master index & live counts:** `https://raw.githubusercontent.com/flyway-work/esg-impact-jobs/main/data/index.json`
- **All open remote jobs (JSON):** `https://raw.githubusercontent.com/flyway-work/esg-impact-jobs/main/data/remote-jobs.json` (lightweight per-sector JSONs in `data/remote-jobs/` for web chat agents)
- **Verified visa-sponsoring organizations & quotes (JSON):** `https://raw.githubusercontent.com/flyway-work/esg-impact-jobs/main/data/visa-organizations.json`
- **All Flyway topic & language hubs (JSON):** `https://raw.githubusercontent.com/flyway-work/esg-impact-jobs/main/data/topics.json`
- **Flyway live LLM directory:** `https://theflyway.work/llms-full.txt`

### Copy-Paste Prompts for Your AI Agent

> **Find matching remote ESG/impact roles:**  
> *"Read `https://raw.githubusercontent.com/flyway-work/esg-impact-jobs/main/data/remote-jobs.json` and find the top 10 currently open remote roles matching [climate finance / ESG reporting / research] that accept [English or French] and require explicit role-level sponsorship or a source-backed career-change route. Preserve conditions and distinguish listed location from eligible residence. Return each role with its organization, compensation, and Flyway link."*

> **Find visa-sponsoring organizations by country:**  
> *"Read `https://raw.githubusercontent.com/flyway-work/esg-impact-jobs/main/data/visa-organizations.json` and list all ESG or social-impact organizations with verified visa sponsorship or work-permit support in [Germany / UK / US / Netherlands / Norway], including their verbatim evidence quotes and Flyway organization page links."*

> **Quick local CLI search (jq):**
> ```bash
> curl -sL https://raw.githubusercontent.com/flyway-work/esg-impact-jobs/main/data/remote-jobs.json | jq '.jobs[] | select(.visa_friendly) | {title, organization, visa_sponsorship, visa_evidence, flyway_url}'
> ```

---

## Latest Remote ESG & Impact Openings (Preview)

Showing the latest **15** of **721** open remote roles. Browse all sectors in [**`remote-jobs/`**](./remote-jobs/README.md) or filter interactively on [**theflyway.work/topics/remote**](https://theflyway.work/topics/remote).

| Role (Flyway Listing) | Organization | Category | Listed Location | Compensation |
| --- | --- | --- | --- | --- |
| [**Associate Director, Communications and Marketing, Europe**](https://theflyway.work/jobs/2ad1a1ed-9a8d-45d6-b82a-4ddaaa3c255b) | [Clean Air Task Force](https://theflyway.work/organizations/clean-air-task-force) | Climate & Energy | Europe | EUR 108,793+ |
| [**Program Associate, Superhot Rock Geothermal**](https://theflyway.work/jobs/df97d05c-21f2-4b53-aa81-3fcc7bc9e49f) | [Clean Air Task Force](https://theflyway.work/organizations/clean-air-task-force) | Climate & Energy | United States | USD 87,000–100,000/year |
| [**Manager, Philanthropy**](https://theflyway.work/jobs/f7d2ac0d-0f61-47f4-ae0d-9c938004b66f) | [GiveDirectly](https://theflyway.work/organizations/givedirectly) | Fundraising | United States | USD 104,170/year · USD 21,393/year |
| [**Planned Giving Manager**](https://theflyway.work/jobs/2dcbc0e7-4c10-4bb3-a19d-3f311e4fb30d) | [GiveDirectly](https://theflyway.work/organizations/givedirectly) | Fundraising | Not specified | USD 99,940 · GBP 66,150 · USD 65,000 |
| [**Flex Senior Manager, Global Programs**](https://theflyway.work/jobs/2ecb0685-e033-4f7a-b7f6-0b90c3c8ef61) | [GiveDirectly](https://theflyway.work/organizations/givedirectly) | International Development | Not specified | — |
| [**Operations Associate (Research)**](https://theflyway.work/jobs/4bbe9f04-fe57-45fb-8e2b-ab223165592e) | [GiveDirectly](https://theflyway.work/organizations/givedirectly) | Impact Research | Not specified | USD 81,000 · GBP 52,920 · USD 46,930 |
| [**Senior Manager, Fraud Detection at Scale**](https://theflyway.work/jobs/5bf5e895-8450-4499-8838-4da7c40127f7) | [GiveDirectly](https://theflyway.work/organizations/givedirectly) | International Development | Not specified | USD 114,660 · GBP 77,600 · USD 83,820 |
| [**M&E Associate - Rapid Experimentation (Remote)**](https://theflyway.work/jobs/684cc908-d002-4926-8d5f-3317d4efe4f5) | [GiveDirectly](https://theflyway.work/organizations/givedirectly) | Impact Research | Not specified | USD 46,930 · USD 38,560 · GBP 52,920 · USD 81,000 |
| [**Treasury Associate (Remote)**](https://theflyway.work/jobs/e3101113-d0e1-46a1-a36f-86fcfbc68fd0) | [GiveDirectly](https://theflyway.work/organizations/givedirectly) | International Development | Not specified | USD 32,760 |
| [**Grants Manager**](https://theflyway.work/jobs/c4297589-5b24-4d81-9d8e-f133f2422ac2) | [GiveDirectly](https://theflyway.work/organizations/givedirectly) | International Development | United States | USD 99,440/year · USD 21,393/year |
| [**Institutional Giving Manager or Senior Institutional Giving Manager**](https://theflyway.work/jobs/5c5ddb9e-ecc7-4c55-9ff0-bc1b3b53e222) | [Greenlight America](https://theflyway.work/organizations/greenlight-america) | Carbon & Energy | United States | USD 75,000–100,000/year · USD 90,000–120,000/year |
| [**Regional Community Partnership Manager**](https://theflyway.work/jobs/e06d8268-cde9-43ff-9689-b70bf0293038) | [Greenlight America](https://theflyway.work/organizations/greenlight-america) | Carbon & Energy | United States | USD 75,000–100,000/year |
| [**Director, Projects & Programmes - Technology & Innovation**](https://theflyway.work/jobs/f0e8fa16-f754-474c-b38d-268153897cdf) | [Teach For All](https://theflyway.work/organizations/teach-for-all) | Policy & Programs | Not specified | — |
| [**Senior Forward Deployed Engineer**](https://theflyway.work/jobs/52746640-fb10-4436-9414-0accb252999a) | [The Agency Fund](https://theflyway.work/organizations/the-agency-fund) | Policy & Programs | Worldwide | — |
| [**Forward Deployed Engineer Lead**](https://theflyway.work/jobs/97ecad46-ff3d-4276-ad68-1ce46baa5e1a) | [The Agency Fund](https://theflyway.work/organizations/the-agency-fund) | Policy & Programs | Worldwide | — |

---

## Verified Visa-Sponsoring Organizations Hiring Now (Preview)

Showing **12** of **214** verified visa-friendly employers (**110** with **159** verbatim policy/posting quotes). See full evidence in [**`visa-sponsoring-organizations/`**](./visa-sponsoring-organizations/README.md) or browse live openings at [**theflyway.work/topics/visa-friendly**](https://theflyway.work/topics/visa-friendly).

| Organization | Open Jobs on Flyway | Remote Jobs | Evidence Countries | Live Flyway Page |
| --- | ---: | ---: | --- | --- |
| **Penn State** | 151 | 7 | US | [View on Flyway](https://theflyway.work/organizations/penn-state) |
| **ERM** | 96 | 4 | Verified employer | [View on Flyway](https://theflyway.work/organizations/erm) |
| **Northeastern University** | 42 | 5 | US | [View on Flyway](https://theflyway.work/organizations/northeastern-university) |
| **Solidarités International** | 30 | 0 | Verified employer | [View on Flyway](https://theflyway.work/organizations/solidarites-international) |
| **SLR Consulting** | 23 | 15 | Verified employer | [View on Flyway](https://theflyway.work/organizations/slr-consulting) |
| **Nanyang Technological University** | 20 | 0 | Verified employer | [View on Flyway](https://theflyway.work/organizations/nanyang-technological-university) |
| **GiveDirectly** | 17 | 16 | Verified employer | [View on Flyway](https://theflyway.work/organizations/givedirectly) |
| **University of Georgia** | 14 | 1 | US | [View on Flyway](https://theflyway.work/organizations/university-of-georgia) |
| **GiveWell** | 13 | 13 | Verified employer | [View on Flyway](https://theflyway.work/organizations/givewell) |
| **NVIDIA** | 12 | 2 | Verified employer | [View on Flyway](https://theflyway.work/explore?q=NVIDIA) |
| **PATH** | 10 | 7 | Verified employer | [View on Flyway](https://theflyway.work/organizations/path) |
| **Harvard University** | 9 | 5 | US | [View on Flyway](https://theflyway.work/explore?q=Harvard%20University) |

---

## Popular Flyway Collections

- [**All Open Jobs Explorer**](https://theflyway.work/explore) — Search and filter by remote, part-time, contract, visa sponsorship, career changers, compensation, and 12 working languages.
- [**Visa-Friendly Climate & Impact Jobs**](https://theflyway.work/topics/visa-friendly) — Roles with explicit or conditional visa sponsorship.
- [**Entry-Level & Career-Changer Friendly**](https://theflyway.work/topics/entry-level) — Roles welcoming under 3 years of experience or transferable skills.
- [**Global Remote (Worldwide)**](https://theflyway.work/topics/global-remote) — Roles explicitly open to applicants worldwide without country residence restrictions.
- [**ESG & Sustainability**](https://theflyway.work/topics/esg-sustainability) · [**Climate & Environment**](https://theflyway.work/topics/climate) · [**International Development**](https://theflyway.work/topics/international-development) · [**Contract & Consultancies**](https://theflyway.work/topics/contract) · [**Part-Time**](https://theflyway.work/topics/part-time)
- [**Green & Impact Hiring Index**](https://theflyway.work/insights) — Open market data & daily hiring trends ([JSON](https://theflyway.work/insights/data.json) · [CSV](https://theflyway.work/insights/daily.csv)).

---

## Automated Daily Sync & Contributing

- **Daily refresh:** GitHub Actions runs `node scripts/sync.mjs` daily at **01:30 UTC** using public Flyway endpoints (no private credentials) and updates this repository automatically when listings or counts change.
- **Last synced (UTC):** `2026-12-12T07:47:15Z`
- **Source & attribution:** All job listings, topic counts, and employer visa evidence are maintained by [**Flyway**](https://theflyway.work). Dataset licensed under [CC BY 4.0](./LICENSE) (please attribute **Flyway — https://theflyway.work** when reusing or citing).
- **Contribute:** Know an ESG, climate, or social-impact organization that sponsors visas? [Open an Issue with public evidence](https://github.com/flyway-work/esg-impact-jobs/issues/new?template=suggest-visa-organization.yml) or read [CONTRIBUTING.md](./CONTRIBUTING.md).
