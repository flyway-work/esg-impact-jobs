#!/usr/bin/env node
/**
 * Daily public sync script for flyway-work/esg-impact-jobs.
 * Fetches 100% public endpoints on https://theflyway.work (zero secrets required)
 * and regenerates README.md, topics/, remote-jobs/, visa-sponsoring-organizations/, and data/.
 */
import fs from 'node:fs';
import { joinDirectoryFacts } from './job-facts.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ORIGIN = 'https://theflyway.work';
const REPO_RAW = 'https://raw.githubusercontent.com/flyway-work/esg-impact-jobs/main';
const UA = 'FlywayOpenDirectoryBot/1.0 (+https://github.com/flyway-work/esg-impact-jobs)';

function decodeHtml(str = '') {
  return String(str)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, ' ')
    .trim();
}

function stripTags(html = '') {
  return decodeHtml(String(html).replace(/<[^>]+>/g, ' '));
}

function mdCell(text = '') {
  return String(text || '—')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim() || '—';
}

function csvCell(val) {
  const s = val == null ? '' : Array.isArray(val) ? val.join('; ') : String(val);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function normKey(s = '') {
  return String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

async function fetchText(url, retries = 5) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(45000), headers: { 'User-Agent': UA } });
      if ((res.status === 429 || res.status === 503) && i < retries-1) {
        const retryAfter = res.headers.get('retry-after');
        const delay = retryAfter && /^\d+$/.test(retryAfter) ? Number(retryAfter)*1000 :
          retryAfter && Number.isFinite(Date.parse(retryAfter)) ? Math.max(0,Date.parse(retryAfter)-Date.now()) : 60000*(i+1);
        await res.body?.cancel();
        await new Promise(resolve => setTimeout(resolve,delay));
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return await res.text();
    } catch (err) {
      if (i === retries - 1) throw err;
      await new Promise(r => setTimeout(r, 800 * (i + 1)));
    }
  }
}

async function fetchJson(url) {
  return JSON.parse(await fetchText(url));
}

// 1. Parse https://theflyway.work/llms-full.txt
function parseLlmsFull(text) {
  const sections = {};
  let current = 'intro';
  sections[current] = [];
  for (const line of text.split(/\r?\n/)) {
    const h = line.match(/^##\s+(.+)$/);
    if (h) {
      current = h[1].trim();
      sections[current] = [];
      continue;
    }
    sections[current].push(line);
  }

  function parseBullets(lines = []) {
    const items = [];
    for (const raw of lines) {
      const m = raw.match(/^\s*-\s+\[([^\]]+)\]\((https:\/\/theflyway\.work[^)]+)\)(?:\s*\(([^)]+)\))?(?::\s*(.*))?$/);
      if (m) {
        const label = m[1].trim();
        const url = m[2].trim();
        const paren = (m[3] || '').trim();
        const desc = (m[4] || '').trim();
        const combined = [paren, desc].filter(Boolean).join(' · ');
        const countMatch = combined.match(/(\d[\d,]*)\s+open/i);
        items.push({
          label,
          url,
          description: desc || paren,
          open_jobs: countMatch ? Number(countMatch[1].replace(/,/g, '')) : null,
        });
      }
    }
    return items;
  }

  return {
    snapshot_bullets: (sections['Live catalog snapshot'] || []).filter(l => l.trim().startsWith('- ')).map(l => l.replace(/^\s*-\s*/, '').trim()),
    start_here: parseBullets(sections['Start here']),
    guides: parseBullets(sections['Career guides']),
    regions: parseBullets(sections['Major world regions']),
    cities: parseBullets(sections['Major hiring cities']),
    languages: parseBullets(sections['Active working languages']),
    countries: parseBullets(sections['All active countries and territories']),
    location_combos: parseBullets(sections['Regional & topic combinations']),
    organizations: parseBullets(sections['All active hiring organizations']),
    topics: parseBullets(sections['All active topic collections']),
  };
}

// 2. Parse job cards from paginated public topic pages (e.g. /topics/remote?page=1..N)
function parseCardsFromTopicHtml(html) {
  const jobs = [];
  const cardBlocks = html.split('<div class="topics-job reading-result-card">').slice(1);
  for (const block of cardBlocks) {
    const chunk = block.split('</article>')[0] || '';
    const hrefMatch = chunk.match(/class="job-card-open-link"[^>]*href="(\/jobs\/[0-9a-f-]+)"/i)
      || chunk.match(/href="(\/jobs\/[0-9a-f-]+)"/i);
    if (!hrefMatch) continue;
    const jobPath = hrefMatch[1];
    const id = jobPath.replace('/jobs/', '');
    const title = stripTags((chunk.match(/<h3[^>]*class="edition-title"[^>]*>([\s\S]*?)<\/h3>/i) || [])[1] || '');
    const orgMatch = chunk.match(/<a[^>]*class="edition-org-name[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i)
      || chunk.match(/<span[^>]*class="edition-org-name[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
    let orgPath = null;
    let organization = '';
    if (orgMatch) {
      if (orgMatch.length === 3) {
        orgPath = orgMatch[1];
        organization = stripTags(orgMatch[2]);
      } else {
        organization = stripTags(orgMatch[1]);
      }
    }
    const summary = stripTags((chunk.match(/<p[^>]*class="edition-desc"[^>]*>([\s\S]*?)<\/p>/i) || [])[1] || '');

    // Extract pills
    const pillsSection = (chunk.match(/<div class="edition-pills">([\s\S]*?)<\/div>/) || [])[1] || '';
    const pills = [...pillsSection.matchAll(/<span[^>]*class="([^"]*edition-pill[^"]*)"[^>]*>([\s\S]*?)<\/span>/gi)]
      .map(m => ({ cls: m[1], text: stripTags(m[2]) }))
      .filter(p => p.text);

    const formats = [];
    const rawLanguages = [];
    let compensation = null;
    let location = null;

    for (const p of pills) {
      const c = p.cls;
      const t = p.text;
      if (/mode-remote|engagement-tag|hours-tag|term-tag/.test(c) || /^(Remote|Part-time|Contract|Short-term|Internship|Fellowship|Flexible|Full-time)$/i.test(t)) {
        if (!formats.includes(t)) formats.push(t);
      } else if (/pill-comp/.test(c)) {
        compensation = t.replace(/[,;:\s]+$/, '').trim() || null;
      } else if (/pill-language/.test(c)) {
        rawLanguages.push(t);
      } else if (/visa|career-changers/i.test(c) || /\bvisa\b|career changer/i.test(t)) {
        continue; // Only presentation fields are read from cards.
      } else if (!location && !/^Remote$/i.test(t)) {
        location = t;
      }
    }

    const languageRequirement = rawLanguages.length ? rawLanguages.join(' · ') : null;
    const languages = [...new Set(
      rawLanguages
        .flatMap(s => s.split(/\s+(?:or|and)\s+|\s*[+,\/;]\s*/i))
        .map(s => s.replace(/^\s*(?:fluent|working|native|proficiency|in)\s+/i, '').trim())
        .filter(Boolean)
    )];

    jobs.push({
      id,
      title,
      organization,
      organization_url: orgPath ? `${ORIGIN}${orgPath}` : `${ORIGIN}/explore?q=${encodeURIComponent(organization)}`,
      summary,
      location: location || 'See Flyway listing',
      work_formats: formats.length ? formats : ['Remote'],
      languages,
      language_requirement: languageRequirement,
      compensation,
      flyway_url: `${ORIGIN}${jobPath}`,
      source: 'Flyway (https://theflyway.work)',
    });
  }

  // Detect max page number visible in pagination
  const pageNums = [...html.matchAll(/\?page=(\d+)/g)].map(m => Number(m[1]));
  const hasNext = /<(?:a|link)\b[^>]*(?:rel="next"|aria-label="Next page")[^>]*>/i.test(html)
    || [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].some(([, attrs, content]) =>
      /\bhref="[^"]*\?page=\d+[^"]*"/i.test(attrs) && /(?:^|>)\s*Next\s*(?:<|$)/i.test(content));
  const maxPageSeen = pageNums.length ? Math.max(...pageNums) : 1;

  return { jobs, maxPageSeen, hasNext };
}

async function fetchAllTopicJobs(topicSlug, maxPagesCap = 50) {
  const seen = new Map();
  let page = 1;
  while (page <= maxPagesCap) {
    const url = page === 1 ? `${ORIGIN}/topics/${topicSlug}` : `${ORIGIN}/topics/${topicSlug}?page=${page}`;
    const html = await fetchText(url);
    const { jobs, hasNext, maxPageSeen } = parseCardsFromTopicHtml(html);
    if (!jobs.length) {
      if (page > 1) throw Error('Empty continuation page: ' + url);
      break;
    }
    let added = 0;
    for (const j of jobs) {
      if (!seen.has(j.id)) {
        seen.set(j.id, j);
        added++;
      }
    }
    if (added === 0) throw Error('Incomplete pagination: ' + url);
    if (!hasNext && page >= maxPageSeen) break;
    if (page >= maxPagesCap) throw Error('Incomplete pagination: ' + url);
    page++;
    await new Promise(r => setTimeout(r, 120));
  }
  return [...seen.values()];
}

// 3. Sector bucketing for remote-jobs/
const SECTORS = [
  {
    slug: 'climate-and-energy',
    title: 'Climate, Energy, Nature & Environment',
    topicUrl: `${ORIGIN}/topics/climate`,
    description: 'Remote roles across climate science, clean energy, carbon markets, biodiversity, conservation, circular economy, sustainable agriculture, and water.',
    match: c => /climate|carbon|energy|nature|biodiversity|environment|conservation|circular|agriculture|food|water|transport|geospatial/i.test(c),
  },
  {
    slug: 'esg-sustainability-and-finance',
    title: 'ESG, Corporate Sustainability & Sustainable Finance',
    topicUrl: `${ORIGIN}/topics/esg-sustainability`,
    description: 'Remote roles across ESG reporting, CSRD/GHG disclosure, sustainable finance, green investment, and corporate sustainability advisory.',
    match: c => /esg|sustainab|finance|investment/i.test(c),
  },
  {
    slug: 'international-development-and-impact',
    title: 'International Development, Global Health & Social Impact',
    topicUrl: `${ORIGIN}/topics/international-development`,
    description: 'Remote roles across international development, humanitarian response, global health, human rights, education, and social-impact nonprofits.',
    match: c => /development|humanitarian|social|health|human rights|community|education|animal/i.test(c),
  },
  {
    slug: 'policy-research-and-comms',
    title: 'Policy, Impact Research, Communications & Data',
    topicUrl: `${ORIGIN}/topics/remote-research`,
    description: 'Remote roles across climate & impact policy, empirical research, science/grant communications, data analysis, and software/technology for impact.',
    match: c => /policy|research|governance|communicat|fundrais|data|tech|engineering/i.test(c),
  },
  {
    slug: 'unclassified',
    title: 'Awaiting sector classification',
    topicUrl: `${ORIGIN}/topics/remote`,
    description: 'These open roles have no supported thematic classification yet.',
    match: c => c === 'Unclassified',
  },
  {
    slug: 'other-impact-roles',
    title: 'Operations, Program Delivery & Cross-Cutting Impact Roles',
    topicUrl: `${ORIGIN}/topics/remote-project-operations`,
    description: 'Operations and other roles outside the named sectors. Unclassified records have no supported sector assignment.',
    match: () => true,
  },
];

function bucketSector(category) {
  for (const s of SECTORS) {
    if (s.match(category || '')) return s.slug;
  }
  return 'other-impact-roles';
}

function writeFile(relPath, content) {
  const full = path.join(ROOT, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
}

function toCsv(rows, columns) {
  const head = columns.join(',');
  const body = rows.map(r => columns.map(c => csvCell(r[c])).join(',')).join('\n');
  return `${head}\n${body}\n`;
}

async function main() {
  const syncedAt = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const today = syncedAt.slice(0, 10);
  console.log(`[sync] Starting Flyway public directory sync at ${syncedAt}...`);

  const llmsRaw = await fetchText(`${ORIGIN}/llms-full.txt`);
  const insights = await fetchJson(`${ORIGIN}/insights/data.json`);
  const cards = await fetchAllTopicJobs('remote', 100);
  const facts = await fetchJson(`${ORIGIN}/api/public/directory/job-facts`);
  const remoteJobs = joinDirectoryFacts(cards, facts);
  const visaTopicJobs = await fetchAllTopicJobs('visa-friendly', 100);
  const llms = parseLlmsFull(llmsRaw);
  console.log(`[sync] Hydrated ${remoteJobs.length} live remote listings`);

  // Build org live URL + active open-job lookup from llms-full.txt
  const liveOrgMap = new Map();
  for (const o of llms.organizations) {
    liveOrgMap.set(normKey(o.label), o);
    const noParen = normKey(o.label.replace(/\s*\([^)]*\)/g, ''));
    if (noParen && !liveOrgMap.has(noParen)) liveOrgMap.set(noParen, o);
    const slugPart = (o.url.match(/\/organizations\/([^/?#]+)/) || [])[1];
    if (slugPart) {
      const slugKey = normKey(slugPart.replace(/-/g, ' '));
      if (slugKey && !liveOrgMap.has(slugKey)) liveOrgMap.set(slugKey, o);
    }
  }

  // Count remote & visa-topic jobs per org
  const remoteCountByOrg = new Map();
  for (const j of remoteJobs) {
    const k = normKey(j.organization);
    remoteCountByOrg.set(k, (remoteCountByOrg.get(k) || 0) + 1);
  }
  const visaTopicCountByOrg = new Map();
  for (const j of visaTopicJobs) {
    const k = normKey(j.organization);
    visaTopicCountByOrg.set(k, (visaTopicCountByOrg.get(k) || 0) + 1);
  }

  // Load verified visa seed and enrich with live Flyway links & counts
  const visaSeed = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'visa-evidence-seed.json'), 'utf8'));
  const seedOrgMap = new Map();
  for (const s of visaSeed.all_visa_friendly_employers) {
    seedOrgMap.set(normKey(s.organization), s);
  }
  const cleanCategoryList = (arr = []) => [...new Set(arr.map(c => (c === '其他' ? 'Other' : String(c || '').trim())).filter(Boolean))];
  const isOffTopicVisaQuote = (e) => {
    const q = String(e.quote || '');
    const u = String(e.source_url || '');
    return /bundestag|list of officials/i.test(`${q} ${u}`) && !/\b(visa|work permit|residence permit|sponsorship|sponsor)\b/i.test(q);
  };
  const normalizeVisaEvidence = (e) => {
    const q = String(e.quote || '');
    if (e.outcome === 'sponsor_available' && /(not always|not guaranteed|may be possible|case[- ]by[- ]case|subject to|rarely|limited)/i.test(q)) {
      return {
        ...e,
        outcome: 'case_by_case',
        support_type: 'Case-by-case / limited visa sponsorship (not guaranteed)',
      };
    }
    return e;
  };

  const verifiedWithEvidence = visaSeed.verified_with_evidence.map(item => {
    const k = normKey(item.organization);
    const live = liveOrgMap.get(k);
    const seedOrg = seedOrgMap.get(k);
    const cleanedEvidence = (item.evidence || []).filter(e => !isOffTopicVisaQuote(e)).map(normalizeVisaEvidence);
    if (!cleanedEvidence.length) return null;
    const countries = [...new Set(cleanedEvidence.map(e => e.country).filter(Boolean))].sort();
    const supportTypes = [...new Set(cleanedEvidence.map(e => e.support_type).filter(Boolean))].sort();
    const activeRemote = remoteCountByOrg.get(k) || 0;
    const activeOpen = live?.open_jobs ?? Math.max(visaTopicCountByOrg.get(k) || 0, activeRemote, seedOrg?.open_jobs_seed ?? 0);
    const currentlyHiring = activeOpen > 0;
    const flywayOrgUrl = live
      ? live.url
      : currentlyHiring
        ? `${ORIGIN}/explore?q=${encodeURIComponent(item.organization)}`
        : `${ORIGIN}/topics/visa-friendly`;
    return {
      organization: item.organization,
      countries,
      support_types: supportTypes,
      latest_checked_at: item.latest_checked_at,
      currently_hiring: currentlyHiring,
      active_open_jobs_on_flyway: activeOpen,
      active_remote_jobs_on_flyway: activeRemote,
      has_dedicated_flyway_page: Boolean(live),
      flyway_url: flywayOrgUrl,
      evidence: cleanedEvidence,
      source: 'Flyway (https://theflyway.work/topics/visa-friendly)',
    };
  }).filter(Boolean).sort((a, b) => b.active_open_jobs_on_flyway - a.active_open_jobs_on_flyway || a.organization.localeCompare(b.organization));

  const allVisaFriendly = visaSeed.all_visa_friendly_employers.map(item => {
    const k = normKey(item.organization);
    const live = liveOrgMap.get(k);
    const evMatch = verifiedWithEvidence.find(v => normKey(v.organization) === k);
    const activeRemote = remoteCountByOrg.get(k) || item.open_remote_jobs_seed || 0;
    const activeOpen = live?.open_jobs ?? Math.max(visaTopicCountByOrg.get(k) || 0, activeRemote, item.open_jobs_seed ?? 0);
    const currentlyHiring = activeOpen > 0;
    return {
      organization: item.organization,
      currently_hiring: currentlyHiring,
      active_open_jobs_on_flyway: activeOpen,
      active_remote_jobs_on_flyway: activeRemote,
      has_verbatim_evidence_record: Boolean(evMatch),
      countries_with_evidence: evMatch ? evMatch.countries : [],
      categories: cleanCategoryList(item.categories),
      flyway_url: live
        ? live.url
        : currentlyHiring
          ? `${ORIGIN}/explore?q=${encodeURIComponent(item.organization)}`
          : `${ORIGIN}/topics/visa-friendly`,
      source: 'Flyway (https://theflyway.work/topics/visa-friendly)',
    };
  }).sort((a, b) => b.active_open_jobs_on_flyway - a.active_open_jobs_on_flyway || a.organization.localeCompare(b.organization));

  const totalQuotes = verifiedWithEvidence.reduce((s, o) => s + o.evidence.length, 0);
  const remoteVisaCount = remoteJobs.filter(j => j.visa_friendly).length;
  const offeredCount = remoteJobs.filter(j => j.visa_sponsorship === 'offered').length;
  const conditionalCount = remoteJobs.filter(j => j.visa_sponsorship === 'conditional').length;
  const sponsorshipSummary = `${remoteVisaCount} visa-friendly (${offeredCount} offered, ${conditionalCount} conditional)`;
  const remoteCareerChangerCount = remoteJobs.filter(j => j.open_to_career_changers).length;
  const snapshotDate = insights.snapshotDate || today;
  const h = insights?.headline || {};
  const benchmarkRows = [];
  if (Number.isFinite(h.openFlexibleJobs)) {
    benchmarkRows.push(`| Open topic-eligible jobs | **${h.openFlexibleJobs.toLocaleString('en-US')}** across ${h.activeEmployers ?? llms.organizations.length} employers & ${h.activeCountries ?? llms.countries.length} countries | [Hiring Index](${ORIGIN}/insights) |`);
  }
  if (Number.isFinite(h.fullyRemoteCount) && Number.isFinite(h.fullyRemoteSharePct)) {
    const ww = Number.isFinite(h.worldwideRemoteCount) ? `; ${h.worldwideRemoteCount} explicitly worldwide` : '';
    benchmarkRows.push(`| Fully remote share | **${h.fullyRemoteSharePct}%** (${h.fullyRemoteCount} remote${ww}) | [Remote jobs](${ORIGIN}/topics/remote) |`);
  }
  if (Number.isFinite(h.medianAnnualizedPayUsd) && Number.isFinite(h.annualizedPaySampleSize)) {
    benchmarkRows.push(`| Median disclosed annual pay | **US$${h.medianAnnualizedPayUsd.toLocaleString('en-US')}** (n = ${h.annualizedPaySampleSize} annualized roles) | [data.json](${ORIGIN}/insights/data.json) |`);
  }
  if (Number.isFinite(h.nonEnglishCount) && Number.isFinite(h.nonEnglishSharePct)) {
    benchmarkRows.push(`| Non-English working languages | **${h.nonEnglishSharePct}%** (${h.nonEnglishCount} roles across ${llms.languages.length} language hubs) | [Languages](${ORIGIN}/languages) |`);
  }
  const benchmarkSection = benchmarkRows.length
    ? `\n## Live Market Benchmark (${snapshotDate})\n\nAuto-synced from the [**Flyway Green & Impact Hiring Index**](${ORIGIN}/insights) ([JSON](${ORIGIN}/insights/data.json) · [CSV](${ORIGIN}/insights/daily.csv)). Role-level visa counts and verified employer records remain tracked separately in this directory.\n\n| Metric | Live Value | Source |\n| --- | --- | --- |\n${benchmarkRows.join('\n')}\n\n---`
    : '';

  // Group remote jobs by sector
  const jobsBySector = Object.fromEntries(SECTORS.map(s => [s.slug, []]));
  for (const j of remoteJobs) {
    jobsBySector[bucketSector(j.category)].push(j);
  }

  // ==================== WRITE DATA FILES (FOR AI AGENTS) ====================
  const indexPayload = {
    name: 'Flyway ESG & Impact Jobs Open Directory',
    website: ORIGIN,
    repository: 'https://github.com/flyway-work/esg-impact-jobs',
    license: 'CC-BY-4.0 (attribution to Flyway https://theflyway.work)',
    synced_at_utc: syncedAt,
    snapshot_date: snapshotDate,
    summary: {
      active_remote_jobs: remoteJobs.length,
      active_remote_visa_friendly_jobs: remoteVisaCount,
      active_remote_career_changer_jobs: remoteCareerChangerCount,
      verified_visa_orgs_with_quotes: verifiedWithEvidence.length,
      verified_visa_evidence_quotes: totalQuotes,
      all_visa_friendly_employers: allVisaFriendly.length,
      active_topic_collections: llms.topics.length,
      active_location_topic_combinations: llms.location_combos.length,
      active_working_languages: llms.languages.length,
      active_countries: llms.countries.length,
      active_hiring_organizations: llms.organizations.length,
      career_guides: llms.guides.length,
    },
    agent_endpoints: {
      index_json: `${REPO_RAW}/data/index.json`,
      remote_jobs_json: `${REPO_RAW}/data/remote-jobs.json`,
      remote_jobs_by_sector_json: Object.fromEntries(SECTORS.map(s => [s.slug, `${REPO_RAW}/data/remote-jobs/${s.slug}.json`])),
      remote_jobs_csv: `${REPO_RAW}/data/remote-jobs.csv`,
      visa_organizations_json: `${REPO_RAW}/data/visa-organizations.json`,
      visa_organizations_csv: `${REPO_RAW}/data/visa-organizations.csv`,
      topics_json: `${REPO_RAW}/data/topics.json`,
      schema_json: `${REPO_RAW}/data/schema.json`,
      flyway_llms_txt: `${ORIGIN}/llms.txt`,
      flyway_llms_full_txt: `${ORIGIN}/llms-full.txt`,
      flyway_insights_json: `${ORIGIN}/insights/data.json`,
    },
    usage_note: 'Every job and organization links directly to its live page on https://theflyway.work where users can read the full posting, filter across all open roles, and access the official employer link.',
  };

  writeFile('data/index.json', JSON.stringify(indexPayload, null, 2) + '\n');
  writeFile('data/topics.json', JSON.stringify({
    synced_at_utc: syncedAt,
    source: `${ORIGIN}/llms-full.txt`,
    snapshot_summary: llms.snapshot_bullets,
    start_here: llms.start_here,
    topics: llms.topics,
    regions: llms.regions,
    cities: llms.cities,
    countries: llms.countries,
    location_combos: llms.location_combos,
    languages: llms.languages,
    guides: llms.guides,
    organizations: llms.organizations,
  }, null, 2) + '\n');

  writeFile('data/remote-jobs.json', JSON.stringify({
    synced_at_utc: syncedAt,
    source: `${ORIGIN}/topics/remote`,
    count: remoteJobs.length,
    jobs: remoteJobs.map(j => ({ ...j, sector: bucketSector(j.category) })),
  }, null, 2) + '\n');

  for (const s of SECTORS) {
    const sectorList = jobsBySector[s.slug].map(j => ({ ...j, sector: s.slug }));
    writeFile(`data/remote-jobs/${s.slug}.json`, JSON.stringify({
      synced_at_utc: syncedAt,
      sector: s.slug,
      title: s.title,
      source: s.topicUrl,
      count: sectorList.length,
      jobs: sectorList,
    }, null, 2) + '\n');
  }

  writeFile('data/remote-jobs.csv', toCsv(
    remoteJobs.map(j => ({ ...j, sector: bucketSector(j.category) })),
    ['id', 'title', 'organization', 'sector', 'category', 'location', 'work_formats', 'languages', 'language_requirement', 'compensation', 'visa_friendly', 'visa_sponsorship', 'visa_evidence', 'visa_basis', 'visa_policy_url', 'open_to_career_changers', 'career_change_evidence', 'experience_min_years', 'remote_scope', 'allowed_work_locations', 'remote_scope_evidence', 'onsite_requirement', 'deadline', 'deadline_at', 'deadline_policy', 'flyway_url', 'organization_url'],
  ));

  writeFile('data/visa-organizations.json', JSON.stringify({
    synced_at_utc: syncedAt,
    source: `${ORIGIN}/topics/visa-friendly`,
    note: 'Employer-level visa-friendliness reflects documented work-visa sponsorship, permit processing, or immigration facilitation in reviewed employer policies or notices. It is not a blanket guarantee for every role; verify sponsorship terms on each listing.',
    verified_with_evidence_count: verifiedWithEvidence.length,
    total_evidence_quotes: totalQuotes,
    all_visa_friendly_employers_count: allVisaFriendly.length,
    verified_with_evidence: verifiedWithEvidence,
    all_visa_friendly_employers: allVisaFriendly,
  }, null, 2) + '\n');

  writeFile('data/visa-organizations.csv', toCsv(
    verifiedWithEvidence.map(o => ({
      organization: o.organization,
      countries: o.countries,
      support_types: o.support_types,
      latest_checked_at: o.latest_checked_at,
      active_open_jobs_on_flyway: o.active_open_jobs_on_flyway ?? '',
      active_remote_jobs_on_flyway: o.active_remote_jobs_on_flyway,
      evidence_count: o.evidence.length,
      sample_quote: o.evidence[0]?.quote || '',
      sample_source_url: o.evidence[0]?.source_url || '',
      flyway_url: o.flyway_url,
    })),
    ['organization', 'countries', 'support_types', 'latest_checked_at', 'active_open_jobs_on_flyway', 'active_remote_jobs_on_flyway', 'evidence_count', 'sample_quote', 'sample_source_url', 'flyway_url'],
  ));

  // ==================== WRITE topics/ ====================
  const topicsReadme = `# Flyway ESG, Climate & Impact Topic Directory

> Auto-updated daily from [theflyway.work](${ORIGIN}) · Last synced: **${today}** (UTC)

Browse Flyway's curated, live-filtered topic collections, applicant regions, working languages, hiring organizations, and career guides. Every link opens a live, totally free collection on **[theflyway.work](${ORIGIN})**.

## Quick Index

| File | Contents | Count |
| --- | --- | ---: |
| [Fields, Work Formats & Core Topics](./fields-and-formats.md) | Core ESG, climate, development, remote, part-time, contract, visa-friendly & career-changer hubs | ${llms.topics.length} collections |
| [Regions, Countries, Languages & Guides](./regions-languages-and-guides.md) | World regions, regional × topic combinations, hiring countries, cities, 12 working languages, and 10 career guides | ${llms.regions.length + llms.location_combos.length + llms.countries.length + llms.cities.length + llms.languages.length + llms.guides.length} hubs |
| [Structured JSON for AI Agents](../data/topics.json) | Machine-readable list of all live Flyway hubs & active hiring organizations | ${llms.organizations.length} org pages |

## Start Here

${llms.start_here.map(x => `- [${x.label}](${x.url})${x.description ? ` — ${x.description}` : ''}`).join('\n')}

## Live Catalog Snapshot

${llms.snapshot_bullets.map(b => `- ${b}`).join('\n')}
`;
  writeFile('topics/README.md', topicsReadme);

  const fieldsMd = `# ESG, Climate & Impact Topic Collections

> Auto-updated daily from [theflyway.work/topics](${ORIGIN}/topics) · Last synced: **${today}** (UTC)

All **${llms.topics.length}** active topic collections on Flyway. Each collection updates continuously as new roles open and expired roles archive.

| Topic Collection | Live Flyway Link | Summary |
| --- | --- | --- |
${llms.topics.map(t => `| **${mdCell(t.label)}** | [View](${t.url}) | ${mdCell(t.description)} |`).join('\n')}
`;
  writeFile('topics/fields-and-formats.md', fieldsMd);

  const regionsMd = `# Regions, Countries, Working Languages & Career Guides

> Auto-updated daily from [theflyway.work](${ORIGIN}) · Last synced: **${today}** (UTC)

## Career Guides (${llms.guides.length})

${llms.guides.map(g => `- [**${g.label}**](${g.url})${g.description ? ` — ${g.description}` : ''}`).join('\n')}

## World Regions (${llms.regions.length})

${llms.regions.map(r => `- [**${r.label}**](${r.url})${r.description ? ` — ${r.description}` : ''}`).join('\n')}
${llms.location_combos.length ? `
## Regional & Topic Combinations (${llms.location_combos.length})

| Regional Combination Hub | Live Flyway Page | Details |
| --- | --- | --- |
${llms.location_combos.map(c => `| **${mdCell(c.label)}** | [View](${c.url}) | ${mdCell(c.description)} |`).join('\n')}
` : ''}

## Active Working Languages (${llms.languages.length})

${llms.languages.map(l => `- [**${l.label}**](${l.url})${l.description ? ` — ${l.description}` : ''}`).join('\n')}

## Major Hiring Cities (${llms.cities.length})

${llms.cities.map(c => `- [**${c.label}**](${c.url})${c.description ? ` — ${c.description}` : ''}`).join('\n')}

## Countries & Territories (${llms.countries.length})

| Country / Territory | Live Flyway Page | Details |
| --- | --- | --- |
${llms.countries.map(c => `| **${mdCell(c.label)}** | [View](${c.url}) | ${mdCell(c.description)} |`).join('\n')}
`;
  writeFile('topics/regions-languages-and-guides.md', regionsMd);

  // ==================== WRITE remote-jobs/ ====================
  const remoteReadme = `# Active Remote ESG, Climate & Impact Jobs

> Auto-updated daily from [theflyway.work/topics/remote](${ORIGIN}/topics/remote) · Last synced: **${today}** (UTC)  
> **${remoteJobs.length}** currently open remote roles · **${sponsorshipSummary}** · **${remoteCareerChangerCount}** open to career changers

Expired roles are removed automatically every day. Every role links directly to its full posting on **[Flyway](${ORIGIN})**, where you can read the full description, check language & eligibility details, save jobs, and jump straight to the official employer application.

## Browse by Sector

| Sector | Open Remote Jobs | Live on Flyway |
| --- | ---: | --- |
${SECTORS.map(s => `| [**${s.title}**](./${s.slug}.md) | ${jobsBySector[s.slug].length} | [View](${s.topicUrl}) |`).join('\n')}

*For AI agents: [\`data/remote-jobs.json\`](../data/remote-jobs.json) · [\`data/remote-jobs.csv\`](../data/remote-jobs.csv)*
`;
  writeFile('remote-jobs/README.md', remoteReadme);

  for (const s of SECTORS) {
    const list = jobsBySector[s.slug];
    const rows = list.map(j => {
      const tags = [
        ...j.work_formats.filter(f => !/^Remote$/i.test(f)),
        ({offered: 'Sponsorship offered', conditional: 'Conditional sponsorship', not_offered: 'No sponsorship',
          local_auth_required: 'Existing work authorization required', not_required: 'Work permit not required'})[j.visa_sponsorship],
        j.visa_friendly && j.visa_basis === 'employer_policy' ? 'Employer policy' : null,
        j.open_to_career_changers ? 'Career-changer friendly' : null,
      ].filter(Boolean).join(', ') || 'Remote';
      const langStr = j.languages.length ? j.languages.join(', ') : 'See listing';
      return `| [**${mdCell(j.title)}**](${j.flyway_url}) | [${mdCell(j.organization)}](${j.organization_url}) | ${mdCell(j.category)} | ${mdCell(j.location)} | ${mdCell(tags)} | ${mdCell(j.compensation || '—')} | ${mdCell(langStr)} |`;
    }).join('\n');

    const md = `# Remote Jobs — ${s.title}

> Auto-updated daily · Last synced: **${today}** (UTC) · **${list.length}** open remote roles  
> Full filters, search, and original employer links: **[View](${s.topicUrl})**

${s.description}

| Role (Flyway Listing) | Organization | Category | Listed Location | Tags | Compensation | Languages |
| --- | --- | --- | --- | --- | --- | --- |
${rows || '| _No active remote openings in this sector today._ | — | — | — | — | — | — |'}

---
*Source: [Flyway](${ORIGIN}) — totally free job board for climate, ESG, sustainability, and social-impact roles.*
`;
    writeFile(`remote-jobs/${s.slug}.md`, md);
  }

  // ==================== WRITE visa-sponsoring-organizations/ ====================
  const visaReadme = `# Verified Visa-Sponsoring ESG & Impact Organizations

> Curated & verified by [Flyway](${ORIGIN}/topics/visa-friendly) · Last synced: **${today}** (UTC)  
> **${verifiedWithEvidence.length}** organizations with **${totalQuotes}** verbatim policy/vacancy quotes · **${allVisaFriendly.length}** total verified visa-friendly employers on Flyway

Finding climate, ESG, sustainability, research, and international development employers that genuinely sponsor work visas or assist with work permits is notoriously hard. This directory compiles **source-backed evidence** collected by [Flyway](${ORIGIN}) from official employer policies and reviewed job postings.

> **Important note on accuracy:** Visa sponsorship and work-permit facilitation are employer-level evidence based on reviewed policies or named vacancies. Eligibility still varies by country, nationality, and specific role — always confirm sponsorship terms on the live posting via Flyway before applying.

## Directory Files

| File | Description | Coverage |
| --- | --- | --- |
| [**Verified Organizations with Verbatim Evidence**](./verified-with-evidence.md) | Country-by-country table with exact policy/posting quotes, support type, verification date & Flyway jobs link | **${verifiedWithEvidence.length}** orgs · **${totalQuotes}** quotes |
| [**All Visa-Friendly ESG & Impact Employers (A–Z)**](./all-visa-friendly-employers.md) | Complete Flyway index of verified visa-friendly employers with live open-job counts | **${allVisaFriendly.length}** employers |
| [**Structured JSON / CSV for AI Agents**](../data/visa-organizations.json) | Filter by country code, sponsorship type, or open-job count programmatically | JSON + CSV |

## Highlights — Visa-Friendly Employers Currently Hiring on Flyway

| Organization | Open Jobs on Flyway | Remote Jobs | Evidence Countries | Live Flyway Page |
| --- | ---: | ---: | --- | --- |
${allVisaFriendly.slice(0, 20).map(o => `| **${mdCell(o.organization)}** | ${o.active_open_jobs_on_flyway} | ${o.active_remote_jobs_on_flyway} | ${mdCell(o.countries_with_evidence.join(', ') || 'Verified employer')} | [View on Flyway](${o.flyway_url}) |`).join('\n')}

Know an ESG, climate, or social-impact organization with public visa-sponsorship evidence? [Submit an organization via Issue](https://github.com/flyway-work/esg-impact-jobs/issues/new?template=suggest-visa-organization.yml).
`;
  writeFile('visa-sponsoring-organizations/README.md', visaReadme);

  const evidenceRowsMd = verifiedWithEvidence.map(o => {
    const primary = o.evidence[0];
    const extraCount = o.evidence.length > 1 ? ` (+${o.evidence.length - 1} more in JSON)` : '';
    const quoteSnippet = primary.quote.length > 180 ? primary.quote.slice(0, 177) + '...' : primary.quote;
    const openDisplay = o.active_open_jobs_on_flyway > 0 ? String(o.active_open_jobs_on_flyway) : '0 (none open today)';
    return `| **${mdCell(o.organization)}** | ${mdCell(o.countries.join(', '))} | ${mdCell(o.support_types.join('; '))} | "${mdCell(quoteSnippet)}"${extraCount} | ${openDisplay} | ${mdCell(o.latest_checked_at || '2026-11')} | [View on Flyway](${o.flyway_url}) |`;
  }).join('\n');

  const verifiedEvidenceMd = `# Verified Visa-Sponsoring ESG & Impact Organizations (With Evidence)

> Last synced: **${today}** (UTC) · **${verifiedWithEvidence.length}** organizations · **${totalQuotes}** verbatim evidence quotes  
> Browse live visa-friendly openings: **[theflyway.work/topics/visa-friendly](${ORIGIN}/topics/visa-friendly)**

Sorted with organizations actively hiring on Flyway first. For all ${totalQuotes} full quotes and source URLs (including multiple countries per organization), query [\`data/visa-organizations.json\`](../data/visa-organizations.json).

| Organization | Countries | Support Type | Verbatim Evidence Quote | Open Jobs | Checked | Flyway |
| --- | --- | --- | --- | ---: | --- | --- |
${evidenceRowsMd}
`;
  writeFile('visa-sponsoring-organizations/verified-with-evidence.md', verifiedEvidenceMd);

  const allVisaMd = `# All Verified Visa-Friendly ESG & Impact Employers (${allVisaFriendly.length})

> Last synced: **${today}** (UTC) · Powered by **[Flyway](${ORIGIN}/topics/visa-friendly)**

Every employer below is verified as visa-friendly in Flyway's employer registry (documented work-visa sponsorship, permit processing, or immigration facilitation for eligible appointments).

| Organization | Open Jobs | Remote Jobs | Verbatim Quote Record | Flyway Page |
| --- | ---: | ---: | --- | --- |
${allVisaFriendly.map(o => `| **${mdCell(o.organization)}** | ${o.active_open_jobs_on_flyway} | ${o.active_remote_jobs_on_flyway} | ${o.has_verbatim_evidence_record ? `Yes (${o.countries_with_evidence.join(', ')})` : 'Employer registry'} | [View on Flyway](${o.flyway_url}) |`).join('\n')}
`;
  writeFile('visa-sponsoring-organizations/all-visa-friendly-employers.md', allVisaMd);

  // ==================== WRITE ROOT README.md ====================
  const featuredRemote = remoteJobs.slice(0, 15);
  const topVisaActive = allVisaFriendly.slice(0, 12);

  const rootReadme = `<div align="center">

<a href="${ORIGIN}">
  <img src="./assets/flyway-logo.png" alt="Flyway Logo" width="84" height="84" />
</a>

# ESG, Climate & Impact Remote Jobs + Visa-Sponsoring Organizations

**A daily-updated, open directory of active remote ESG, climate, sustainability, and social-impact jobs — plus verified visa-sponsoring organizations with verbatim evidence.**  
*Built for both job seekers and AI agents. Powered by [**Flyway**](${ORIGIN}) (totally free).*

[![Website](https://img.shields.io/badge/Website-theflyway.work-159F5B?style=flat-square)](${ORIGIN})
[![Last Updated](https://img.shields.io/badge/Last_Updated-${today.replace(/-/g, '--')}-2b60c7?style=flat-square)](${ORIGIN}/explore)
[![Open Remote Jobs](https://img.shields.io/badge/Open_Remote_Jobs-${remoteJobs.length}-159F5B?style=flat-square)](./remote-jobs/README.md)
[![Visa-Sponsoring Orgs](https://img.shields.io/badge/Visa_Friendly_Orgs-${allVisaFriendly.length}-6b45a0?style=flat-square)](./visa-sponsoring-organizations/README.md)
[![Languages](https://img.shields.io/badge/Working_Languages-${llms.languages.length}-48627f?style=flat-square)](./topics/regions-languages-and-guides.md)
[![License: CC BY 4.0](https://img.shields.io/badge/Data_License-CC_BY_4.0-555555?style=flat-square)](./LICENSE)

[Remote Climate Jobs](${ORIGIN}/topics/remote-climate) · [Remote ESG Jobs](${ORIGIN}/topics/remote-esg-sustainability) · [Visa-Sponsored Jobs](${ORIGIN}/topics/visa-sponsored) · [Visa-Friendly Jobs](${ORIGIN}/topics/visa-friendly) · [Explore All Jobs](${ORIGIN}/explore) · [Hiring Index](${ORIGIN}/insights) · [Structured JSON/CSV](./data/README.md)

</div>

---

## What's Inside

This repository is automatically synced **every day** from [**Flyway**](${ORIGIN}) — a totally free job board covering full-time, remote, part-time, contract, and short-term opportunities in **climate, ESG, sustainability, biodiversity, global health, and international development**. Expired listings drop off automatically so every link stays live.

| Folder | What You'll Find | Current Snapshot (${today}) |
| --- | --- | --- |
| [**\`topics/\`**](./topics/README.md) | Curated topic hubs, world regions, 54+ countries, 12 working languages & 10 career guides | **${llms.topics.length}** topics |
| [**\`remote-jobs/\`**](./remote-jobs/README.md) | All currently open remote ESG, climate & impact roles organized by sector (links to live Flyway pages) | **${remoteJobs.length}** open remote jobs · ${sponsorshipSummary} |
| [**\`visa-sponsoring-organizations/\`**](./visa-sponsoring-organizations/README.md) | Verified ESG & impact employers offering visa sponsorship or work-permit assistance, with verbatim quotes | **${allVisaFriendly.length}** visa-friendly orgs (${verifiedWithEvidence.length} with policy/job quotes) |
| [**\`data/\`**](./data/README.md) | Clean JSON & CSV datasets + schema specifically structured for AI agents & scripts | \`remote-jobs.json\`, \`visa-organizations.json\`, \`topics.json\` |
${benchmarkSection}

## Search This Directory with an AI Agent

**We actively encourage using AI agents** (ChatGPT, Claude, Codex, Cursor, Perplexity, or local CLI agents) to search and filter this repository in seconds instead of reading hundreds of rows manually.

### Direct Raw Data URLs for Agents

- **Master index & live counts:** \`${REPO_RAW}/data/index.json\`
- **All open remote jobs (JSON):** \`${REPO_RAW}/data/remote-jobs.json\` (lightweight per-sector JSONs in \`data/remote-jobs/\` for web chat agents)
- **Verified visa-sponsoring organizations & quotes (JSON):** \`${REPO_RAW}/data/visa-organizations.json\`
- **All Flyway topic & language hubs (JSON):** \`${REPO_RAW}/data/topics.json\`
- **Flyway live LLM directory:** \`${ORIGIN}/llms-full.txt\`

### Copy-Paste Prompts for Your AI Agent

> **Find matching remote ESG/impact roles:**  
> *"Read \`${REPO_RAW}/data/remote-jobs.json\` and find the top 10 currently open remote roles matching [climate finance / ESG reporting / research] that accept [English or French] and require explicit role-level sponsorship or a source-backed career-change route. Preserve conditions and distinguish listed location from eligible residence. Return each role with its organization, compensation, and Flyway link."*

> **Find visa-sponsoring organizations by country:**  
> *"Read \`${REPO_RAW}/data/visa-organizations.json\` and list all ESG or social-impact organizations with verified visa sponsorship or work-permit support in [Germany / UK / US / Netherlands / Norway], including their verbatim evidence quotes and Flyway organization page links."*

> **Quick local CLI search (jq):**
> \`\`\`bash
> curl -sL ${REPO_RAW}/data/remote-jobs.json | jq '.jobs[] | select(.visa_friendly) | {title, organization, visa_sponsorship, visa_evidence, flyway_url}'
> \`\`\`

---

## Latest Remote ESG & Impact Openings (Preview)

Showing the latest **${featuredRemote.length}** of **${remoteJobs.length}** open remote roles. Browse all sectors in [**\`remote-jobs/\`**](./remote-jobs/README.md) or filter interactively on [**theflyway.work/topics/remote**](${ORIGIN}/topics/remote).

| Role (Flyway Listing) | Organization | Category | Listed Location | Compensation |
| --- | --- | --- | --- | --- |
${featuredRemote.map(j => `| [**${mdCell(j.title)}**](${j.flyway_url}) | [${mdCell(j.organization)}](${j.organization_url}) | ${mdCell(j.category)} | ${mdCell(j.location)} | ${mdCell(j.compensation || '—')} |`).join('\n')}

---

## Verified Visa-Sponsoring Organizations Hiring Now (Preview)

Showing **${topVisaActive.length}** of **${allVisaFriendly.length}** verified visa-friendly employers (**${verifiedWithEvidence.length}** with **${totalQuotes}** verbatim policy/posting quotes). See full evidence in [**\`visa-sponsoring-organizations/\`**](./visa-sponsoring-organizations/README.md) or browse live openings at [**theflyway.work/topics/visa-friendly**](${ORIGIN}/topics/visa-friendly).

| Organization | Open Jobs on Flyway | Remote Jobs | Evidence Countries | Live Flyway Page |
| --- | ---: | ---: | --- | --- |
${topVisaActive.map(o => `| **${mdCell(o.organization)}** | ${o.active_open_jobs_on_flyway} | ${o.active_remote_jobs_on_flyway} | ${mdCell(o.countries_with_evidence.join(', ') || 'Verified employer')} | [View on Flyway](${o.flyway_url}) |`).join('\n')}

---

## Popular Flyway Collections

- [**All Open Jobs Explorer**](${ORIGIN}/explore) — Search and filter by remote, part-time, contract, visa sponsorship, career changers, compensation, and 12 working languages.
- [**Visa-Sponsored Jobs**](${ORIGIN}/topics/visa-sponsored) — Roles with an explicit sponsorship offer or documented discretionary sponsorship policy.
- [**Visa-Friendly Climate & Impact Jobs**](${ORIGIN}/topics/visa-friendly) — Visa-sponsored roles plus open listings at employers with documented work-visa support history.
- [**Entry-Level & Career-Changer Friendly**](${ORIGIN}/topics/entry-level) — Roles welcoming under 3 years of experience or transferable skills.
- [**Global Remote (Worldwide)**](${ORIGIN}/topics/global-remote) — Roles explicitly open to applicants worldwide without country residence restrictions.
- [**Remote Climate & Environment Jobs**](${ORIGIN}/topics/remote-climate) · [**Remote ESG & Sustainability Jobs**](${ORIGIN}/topics/remote-esg-sustainability) · [**All Remote Impact Jobs**](${ORIGIN}/topics/remote)
- [**Remote Jobs in United States**](${ORIGIN}/locations/united-states/remote) · [**Remote Jobs in Europe**](${ORIGIN}/locations/europe/remote) · [**Remote Jobs in United Kingdom**](${ORIGIN}/locations/united-kingdom/remote) · [**Climate Jobs in Europe**](${ORIGIN}/locations/europe/climate)
- [**ESG & Sustainability**](${ORIGIN}/topics/esg-sustainability) · [**Climate & Environment**](${ORIGIN}/topics/climate) · [**International Development**](${ORIGIN}/topics/international-development) · [**Contract & Consultancies**](${ORIGIN}/topics/contract) · [**Part-Time**](${ORIGIN}/topics/part-time)
- [**Green & Impact Hiring Index**](${ORIGIN}/insights) — Open market data & daily hiring trends ([JSON](${ORIGIN}/insights/data.json) · [CSV](${ORIGIN}/insights/daily.csv)).

---

## Automated Daily Sync & Contributing

- **Daily refresh:** GitHub Actions runs \`node scripts/sync.mjs\` daily at **01:30 UTC** using public Flyway endpoints (no private credentials) and updates this repository automatically when listings or counts change.
- **Last synced (UTC):** \`${syncedAt}\`
- **Source & attribution:** All job listings, topic counts, and employer visa evidence are maintained by [**Flyway**](${ORIGIN}). Dataset licensed under [CC BY 4.0](./LICENSE) (please attribute **Flyway — https://theflyway.work** when reusing or citing).
- **Contribute:** Know an ESG, climate, or social-impact organization that sponsors visas? [Open an Issue with public evidence](https://github.com/flyway-work/esg-impact-jobs/issues/new?template=suggest-visa-organization.yml) or read [CONTRIBUTING.md](./CONTRIBUTING.md).
`;
  writeFile('README.md', rootReadme);

  console.log('[sync] All files generated successfully.');
}

main().catch(err => {
  console.error('[sync] Failed:', err);
  process.exit(1);
});
