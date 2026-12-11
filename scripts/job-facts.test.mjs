import assert from 'node:assert/strict';
import test from 'node:test';
import { joinDirectoryFacts } from './job-facts.mjs';

const id = 'ce34f84b-66e1-4084-9bd1-8a4486be78f9';
const second = 'b78db8fb-0929-4952-82f6-a15c6cd20381';
const facts = {
  id, category: 'Unclassified', visa_friendly: false, visa_sponsorship: 'not_offered',
  visa_evidence: 'Harvard University is unable to provide visa sponsorship for this position',
  visa_basis: 'job_notice', visa_policy_url: null,
  open_to_career_changers: false, career_change_evidence: null, experience_min_years: null,
  remote_scope: 'unknown', allowed_work_locations: [], remote_scope_evidence: null,
  onsite_requirement: null, deadline: null, deadline_at: null, deadline_policy: null,
};
const feed = (...jobs) => ({ version: 1, jobs });
const card = { id, organization: 'Harvard University', location: 'United States' };

test('published fields come from the website, even if card badges disagree', () => {
  const [job] = joinDirectoryFacts([
    { ...card, category: 'Impact & ESG', visa_friendly: true, open_to_career_changers: true },
  ], feed({ ...facts, private_source: 'internal' }));
  assert.deepEqual(job, { ...card, ...facts });
});

test('server dates, conditional eligibility and reviewed restrictions pass through without reinterpretation', () => {
  const extra = { ...facts, id: second, deadline: '2026-12-20', deadline_at: null, visa_sponsorship: 'conditional', visa_friendly: true,
    visa_basis: 'employer_policy', visa_policy_url: 'https://example.org/careers/visa',
    allowed_work_locations: ['Canada'], remote_scope: 'restricted', onsite_requirement: 'One day per week in Ottawa' };
  const jobs = joinDirectoryFacts([card, { id: second }], feed(extra, facts));
  assert.deepEqual(jobs, [{ ...card, ...facts }, extra]);
  for (const status of ['local_auth_required', 'not_required', 'unknown', 'offered']) {
    const f = { ...facts, visa_sponsorship: status, visa_friendly: status === 'offered', deadline_at: '2026-12-20T18:00:00+01:00' };
    assert.deepEqual(joinDirectoryFacts([card], feed(f))[0], { ...card, ...f });
  }
});

test('missing fields, invalid types or dates and contradictory flags abort the release', () => {
  const { deadline, ...missing } = facts;
  for (const row of [missing, { ...facts, visa_evidence: {} }, { ...facts, deadline: '2026-02-30' },
    { ...facts, deadline_at: '2026-12-02T10:00:00' }, { ...facts, visa_friendly: true }, { ...facts, visa_sponsorship: 'conditional', visa_friendly: false },
    { ...facts, visa_sponsorship: 'sponsored' }, { ...facts, remote_scope: null },
    { ...facts, visa_basis: 'unverified' }, { ...facts, visa_policy_url: 'http://example.org' }]) {
    assert.throws(() => joinDirectoryFacts([card], feed(row)));
  }
});

test('publishing requires a nonempty exact inventory with one row per remote job', () => {
  const otherCard = { id: second };
  const otherFacts = { ...facts, id: second };
  for (const [cards, payload] of [
    [[], feed()], [[card], feed()], [[card], { version: 2, jobs: [facts] }],
    [[card], feed(otherFacts)], [[card], feed(facts, otherFacts)], [[card, otherCard], feed(facts, facts)],
    [[card, card], feed(facts, otherFacts)],
  ]) assert.throws(() => joinDirectoryFacts(cards, payload));
});
