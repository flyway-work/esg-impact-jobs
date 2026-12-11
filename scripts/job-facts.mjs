import { load } from 'cheerio';

export const clean = value => String(value ?? '').replace(/[’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
const key = value => clean(value).replace(/\*\*/g,'').toLowerCase();

export function readPublicDetail(html, id) {
  const $ = load(html);
  const article = $('.job-detail-page .detail-main');
  if (!article.length || !article.find('h1').length) throw Error('Missing Flyway job detail: ' + id);
  if (article.find('.job-closed-notice').length) return { closed: true };
  const notice = article.find('.detail-content .job-rich-text').first();
  const quotes = article.find('.detail-content .job-rich-text').filter((_, el) => {
    const heading = $(el).prev('h2').text().trim();
    return heading === 'About the job' || heading === 'Qualifications';
  }).find('p,li,h3,h4,td').map((_, el) => clean($(el).text())).get();
  const clock = article.find('.detail-facts span').filter((_, el) => /^Deadline\b/i.test(clean($(el).text()))).find('time').attr('datetime');
  let validThrough = null;
  for (const script of $('script[type="application/ld+json"]').toArray()) {
    const json = JSON.parse($(script).text());
    const nodes = Array.isArray(json) ? json : [json,...(json?.['@graph'] || [])];
    const posting = nodes.find(item => item?.['@type'] === 'JobPosting' && item.identifier?.value === id);
    if (typeof posting?.validThrough === 'string') validThrough = posting.validThrough;
  }
  return { body: quotes.join('\n') || clean(notice.text()), deadline: clock || validThrough?.slice(0,10) || null,
    deadline_at: validThrough && /T.*(?:Z|[+-]\d\d:\d\d)$/i.test(validThrough) ? validThrough : null,
    summary: clean(article.find('.detail-lead').text()), category: clean(article.find('.detail-eyebrow a:not(.detail-engagement)').first().text()) || null };
}

function findEvidence(source, hint) {
  return hint && key(source).includes(key(hint)) ? clean(hint) : null;
}

// Reviewed clauses are only valid while they occur in this job's source text.
// Without a reviewed clause we recognize narrow, explicit role-level wording.
function sponsorship(body, reviewed) {
  const evidence = findEvidence(body, reviewed?.quote);
  const lines = body.split(/\n|(?<=[.!?])\s+(?=[A-Z])/).map(clean);
  const mentions = lines.filter(s => /visa|immigration|work authorization/i.test(s));
  const conditional = mentions.find(s => s.length <= 340 && /(?:visa sponsorship.{0,75}(?:may be possible|not guaranteed|exceptional candidates|case.by.case)|may (?:be able to )?sponsor (?:a |work )?visas?)/i.test(s));
  const negative = mentions.find(s => s.length <= 290 && /(?:^no visa sponsorship[.!]?$|(?:unable to|cannot|can't|does not|do not|will not) (?:provide|offer) (?:employment )?visa sponsorship|visa sponsorship (?:is not|isn't) (?:available|offered|provided)|visa sponsorship cannot be provided|do not sponsor visas|unable to sponsor or take over sponsorship)/i.test(s));
  if (evidence && reviewed.status === 'not_offered') return ['not_offered',evidence];
  if (negative && /(?:for this (?:position|role)|for new hires)/i.test(negative)) return ['not_offered',negative];
  if (evidence && reviewed.status === 'conditional') return ['conditional',evidence];
  if (conditional) return ['conditional',conditional];
  if (negative) {
    // A refusal limited to a jurisdiction leaves other countries unresolved.
    return [/\bin the (?:U\.?S\.?|U\.?K\.?|United States|United Kingdom)\b/i.test(negative) ? 'unknown' : 'not_offered',negative];
  }
  const offered = mentions.find(s => /^(?:we (?:(?:will|do) )?(?:offer|provide) (?:work )?visa sponsorship for this (?:role|position)|(?:work )?visa sponsorship is (?:offered|provided|available) for this (?:role|position))[.!]?$/i.test(s));
  if (offered || (evidence && reviewed.status === 'offered')) return ['offered',offered || evidence];
  return ['unknown',null];
}

export function jobFacts(card, source, review = {}) {
  const body = source.body || '';
  const summary = clean(source.summary || card.summary);
  const visa = sponsorship(body, review.visa);
  const careerQuote = card.open_to_career_changers && (findEvidence(body,review.career_quote) ||
    body.split(/\n|(?<=[.!?])\s+(?=[A-Z])/).map(clean).find(s => s.length <= 220 && /\bwe (?:explicitly )?welcome (?:applications from )?(?:career changers|candidates from adjacent fields)\b/i.test(s)));
  const text = summary + '\n' + body;
  let scope = review.remote && findEvidence(text, review.remote.quote) ? review.remote : null;
  if (!scope) {
    const line = summary.match(/(?:fully remote (?:worldwide|anywhere in the world)|(?:applicants|candidates) (?:from anywhere in the world|worldwide) (?:are welcome|may apply)|(?:this (?:position|role) is |fully )?remote within (?:the )?[A-Z][A-Za-z -]{1,45}(?=[.,;]))/i)?.[0];
    if (line && !/except|excluding|but only|restricted to|must (?:reside|live|be based)/i.test(summary.replace(line,''))) {
      const location = line.match(/remote within (?:the )?(.+)$/i)?.[1];
      const named = location && /^(?:United States|US|USA|United Kingdom|UK|Canada|India|Germany|Spain|Poland|Australia|Brazil|North America|Europe)$/i.test(location);
      if (named || (!location && !/\bnot\b|exception|excluding/i.test(summary))) scope = {scope:location?'restricted':'worldwide',locations:location?[location]:[],quote:line};
    }
  }
  const onsite = findEvidence(text, review.onsite_quote);
  const visibleCategory = source.category || card.category;
  const category = visibleCategory && !/^(other|其他|unclassified)$/i.test(visibleCategory) ? visibleCategory :
    review.category && findEvidence(summary,review.category.quote) ? review.category.value : 'Unclassified';
  const requiredExperience = findEvidence(body,review.experience_quote);
  return { category, visa_friendly: visa[0] === 'offered', visa_sponsorship: visa[0], visa_evidence: visa[1],
    open_to_career_changers: Boolean(careerQuote), career_change_evidence: careerQuote || null,
    experience_min_years: requiredExperience ? review.experience_min_years : null,
    remote_scope: scope?.scope || 'unknown', allowed_work_locations: scope?.locations || [], remote_scope_evidence: scope?.quote || null,
    onsite_requirement: onsite || null, deadline: source.deadline || null, deadline_at: source.deadline_at || null,
    deadline_policy: !source.deadline && !source.deadline_at ? text.match(/(?:applications? (?:are |will be )?(?:accepted|reviewed) on a rolling basis|open until filled)/i)?.[0] || null : null };
}
