import assert from 'node:assert/strict';
import test from 'node:test';
import { jobFacts, readPublicDetail } from './job-facts.mjs';

test('employer badges and listed country do not set applicant eligibility', () => {
  const result = jobFacts({visa_friendly:true, location:'United States', open_to_career_changers:true},
    {body:'Applicants must be qualified.', summary:'Work on a global project.'});
  assert.equal(result.visa_sponsorship,'unknown');
  assert.equal(result.visa_friendly,false);
  assert.equal(result.remote_scope,'unknown');
  assert.equal(result.open_to_career_changers,false);
  assert.equal(result.category,'Unclassified');
});

test('the notice determines visa status and preserves territorial limits', () => {
  const decide = body => jobFacts({}, {body}).visa_sponsorship;
  assert.equal(decide('Harvard University is unable to provide visa sponsorship for this position.'),'not_offered');
  assert.equal(decide('We may be able to sponsor visas for exceptional candidates.'),'conditional');
  assert.equal(decide('We are unable to sponsor or take over sponsorship of employment visas in the U.S. at this time.'),'unknown');
  assert.equal(decide('We provide visa sponsorship for this role.'),'offered');
});

test('reviewed clauses are invalidated when removed from the job', () => {
  const review = {career_quote:'We welcome candidates from adjacent fields.', remote:{scope:'restricted',locations:['Canada'],quote:'Remote within Canada'}};
  const card = {open_to_career_changers:true};
  assert.equal(jobFacts(card,{body:review.career_quote,summary:'Remote within Canada.'},review).open_to_career_changers,true);
  const revised = jobFacts(card,{body:'Previous sector experience required.',summary:'Location to be confirmed.'},review);
  assert.equal(revised.open_to_career_changers,false);
  assert.equal(revised.remote_scope,'unknown');
});

test('deadline is read from the matching role, with its source precision', () => {
  const page = time => '<main class="job-detail-page"><article class="detail-main"><h1>A role</h1><div class="detail-facts"><span>Source posted <time datetime="2026-11-03"></time></span>'+time+'</div></article></main>';
  const tag = (id, date) => '<script type="application/ld+json">'+JSON.stringify({'@type':'JobPosting',identifier:{value:id},validThrough:date})+'</script>';
  const html = page('<span>Deadline <time datetime="2026-12-20">20 Dec</time></span>') + tag('another','2026-12-02T09:00:00Z');
  assert.equal(readPublicDetail(html,'ours').deadline,'2026-12-20');
  assert.equal(readPublicDetail(html,'ours').deadline_at,null);
  assert.equal(readPublicDetail(page('')+tag('ours','2026-12-20T18:00:00Z'),'ours').deadline_at,'2026-12-20T18:00:00Z');
  assert.equal(readPublicDetail(page(''),'ours').deadline,null);
});
