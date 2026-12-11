const visaStatuses = new Set(['offered', 'conditional', 'not_offered', 'local_auth_required', 'not_required', 'unknown']);
const remoteScopes = new Set(['worldwide', 'restricted', 'unknown']);
const text = value => typeof value === 'string' && value.trim().length > 0;
const optionalText = value => value === null || text(value);
function publicUrl(value) {
  if (value === null) return true;
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}
const uuid = value => typeof value === 'string' && /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value);

function date(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const day = new Date(value + 'T00:00:00Z');
  return Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === value;
}

function instant(value) {
  return typeof value === 'string' && date(value.slice(0, 10)) &&
    /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/i.test(value) &&
    Number.isFinite(Date.parse(value));
}

// The website owns these decisions. This list is also the export boundary.
const fields = {
  id: uuid,
  category: text,
  visa_sponsorship: value => visaStatuses.has(value),
  visa_friendly: value => typeof value === 'boolean',
  visa_evidence: optionalText,
  visa_basis: value => value === null || value === 'job_notice' || value === 'employer_policy',
  visa_policy_url: publicUrl,
  open_to_career_changers: value => typeof value === 'boolean',
  career_change_evidence: optionalText,
  experience_min_years: value => value === null || (Number.isFinite(value) && value >= 0),
  remote_scope: value => remoteScopes.has(value),
  allowed_work_locations: value => Array.isArray(value) && value.every(text),
  remote_scope_evidence: optionalText,
  onsite_requirement: optionalText,
  deadline: value => value === null || date(value),
  deadline_at: value => value === null || instant(value),
  deadline_policy: optionalText,
};

export function joinDirectoryFacts(cards, payload) {
  if (payload?.version !== 1 || !Array.isArray(payload.jobs)) {
    throw Error('Expected website directory job facts version 1.');
  }
  if (!cards.length || cards.length !== payload.jobs.length) {
    throw Error('Remote cards and website job facts have different or empty inventories.');
  }

  const byId = new Map();
  for (const job of payload.jobs) {
    if (!job || typeof job !== 'object' || Array.isArray(job)) throw Error('Invalid directory fact row.');
    for (const [field, valid] of Object.entries(fields)) {
      if (!Object.hasOwn(job, field) || !valid(job[field])) {
        throw Error('Invalid website job fact ' + field + ' for ' + job.id);
      }
    }
    if (job.visa_friendly !== ['offered', 'conditional'].includes(job.visa_sponsorship)) {
      throw Error('Contradictory website sponsorship fields for ' + job.id);
    }
    if (byId.has(job.id)) throw Error('Duplicate website job facts for ' + job.id);
    byId.set(job.id, Object.fromEntries(Object.keys(fields).map(field => [field, job[field]])));
  }
  return cards.map(card => {
    const facts = byId.get(card.id);
    if (!facts) throw Error('Missing or duplicate remote card ID ' + card.id);
    byId.delete(card.id);
    return { ...card, ...facts };
  });
}
