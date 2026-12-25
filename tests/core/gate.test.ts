import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { fairHousing } from '../../src/core/gate/fairhousing.ts';
import { removeSensitive, scanSensitive } from '../../src/core/gate/sensitive.ts';
import type { AdType, PropertyDetail } from '../../src/core/types.ts';
import { identity, makeDesk, mapleStreet, type Made } from '../fixtures/desk.ts';

describe('fair-housing phrases', () => {
  test.each([
    'Perfect for a young family.', 'A safe neighborhood.', 'Ideal for empty nesters', 'Great home for growing families', 'Family-friendly street', 'Walking distance to St. Mary’s Church',
    'No children', 'Top-rated schools', 'An exclusive community', 'Great for young professionals', 'not suitable for wheelchairs', 'low crime area', 'Christian family', 'a safe, quiet neighborhood', 'Perfect place for retirees',
  ])('blocks: %s', t => expect(fairHousing(t).blocks.length).toBeGreaterThan(0));
  test.each([
    'Step-free entry and a family room off the kitchen.', 'Single-family home with white cabinets.', '12 Church Street, Temple, TX', 'Large primary bedroom with a walk-in closet.', 'Built-in safe in the study.', 'Guest suite with its own entrance.',
    'Community pool and a park two blocks away.', 'Children’s Museum is on the same road.', 'Safe room built in 2019.',
  ])('allows: %s', t => expect(fairHousing(t).blocks).toEqual([]));
  test('the highlighted words are exactly what was written', () => expect(fairHousing('It’s a SAFE neighborhood.').blocks[0]!.quote).toBe('SAFE neighborhood'));
});

describe('things never stored about a person', () => {
  test.each(['They have two kids', 'She is pregnant', 'He’s going through a divorce', 'they are Catholic', 'hes jewish so no saturday calls', 'shes 72.', 'theyre muslim', 'nice Hispanic couple', 'she is 72.', 'uses a wheelchair', 'SSN 123-45-6789', 'routing number 111000025', 'their church is nearby', 'recovering from surgery', 'an elderly couple'])(
    'catches: %s', t => expect(scanSensitive(t).length).toBeGreaterThan(0));
  test.each(['Liked the family room', 'Worried about the age of the roof', 'wants white cabinets', 'budget is 450,000', 'call at 512-555-0142', 'house is 30 years old brick', 'near the church parking lot', 'they liked the black granite', 'listing expires in 30 days', 'They have two offers', 'has a small pool', 'Offer is 98% of list'])(
    'leaves alone: %s', t => expect(scanSensitive(t)).toEqual([]));
  test('removes the clause and keeps the rest', () => {
    const r = removeSensitive('Showed Maple St. They have three kids, and they loved the yard. Call Friday.');
    expect(r.text).toContain('Showed Maple St.'); expect(r.text).toContain('loved the yard'); expect(r.text).toContain('Call Friday');
    expect(r.text).not.toMatch(/kids/); expect(r.removed).toEqual(['family makeup']);
  });
});

describe('the approval gate', () => {
  let m: Made, p: PropertyDetail;
  beforeEach(async () => { m = await makeDesk(); identity(m); p = mapleStreet(m); });
  afterEach(async () => { m.store.close(); await m.ollama.close(); });
  const ad = async (body: string, type: AdType = 'mls', subject = '') => m.desk.review(m.store.addDraft({ type, purpose: 'marketing', contactId: null, propertyId: p.id, subject, body }).id);
  const codes = (v: { check: { blocks: { code: string }[] } }) => v.check.blocks.map(b => b.code);

  test('copy that matches its facts can be approved and released', async () => {
    const v = await ad('Three bedrooms and two baths in 1,840 square feet. The fenced back yard has two pecan trees.');
    expect(v.check.blocks).toEqual([]);
    expect(v.check.summary).toBe('No concerns found in the text reviewed.');
    expect(m.desk.approve(v.id, v.body).status).toBe('approved');
    expect(m.desk.release(v.id).text).toBe(v.body);
  });
  test.each(['Perfect for a young family.', 'Set in a safe neighborhood.'])('blocks "%s"', async t => {
    const v = await ad(`Three bedrooms and two baths. ${t}`);
    expect(codes(v)).toContain('fair_housing');
    expect(() => m.desk.approve(v.id, v.body)).toThrow(/Not ready/);
  });
  test('"step-free entry" passes when verified, even if the model objects', async () => {
    m.ollama.replies.review = () => ({ concerns: [{ quote: 'Step-free entry', reason: 'Refers to disability', suggestion: 'Remove it.' }] });
    expect((await ad('Step-free entry.')).check.blocks).toEqual([]);
    m.store.saveFact({ ...p.facts.find(f => f.label === 'Entry')!, verified: false });
    expect(codes(await ad('Step-free entry from the drive.'))).toContain('fact_unverified');
  });
  test('an invented pool is highlighted, and a fact saying "no" is not support', async () => {
    const v = await ad('Three bedrooms and a sparkling pool.');
    expect(v.check.blocks).toContainEqual(expect.objectContaining({ code: 'fact_missing', quote: 'pool' }));
  });
  test('wrong numbers are caught, in digits or words', async () => {
    expect(codes(await ad('Four bedrooms.'))).toContain('fact_missing');
    expect((await ad('Four bedrooms.')).check.blocks[0]!.quote).toMatch(/Four bed/);
    expect(codes(await ad('Offers 2,100 sq ft.'))).toContain('fact_missing');
    expect(codes(await ad('3 baths.'))).toContain('fact_missing');           // 3 is the bedroom count
  });
  test('a sentence it cannot trace waits for her, and only for that sentence', async () => {
    const v = await ad('Three bedrooms. Mornings here start slowly.');
    expect(codes(v)).toEqual(['untraced']);
    const ok = m.desk.view(m.store.updateDraft(v.id, { confirmed: ['Mornings here start slowly.'] }));
    expect(ok.check.blocks).toEqual([]);
    expect(codes(await m.desk.review(m.store.updateDraft(v.id, { body: 'Three bedrooms. Mornings here start in the heated pool.' }).id))).toContain('fact_missing');
  });
  test('confirming a sentence never excuses an invented feature', async () => {
    const v = await ad('It has a pool.');
    expect(codes(m.desk.view(m.store.updateDraft(v.id, { confirmed: ['It has a pool.'] })))).toContain('fact_missing');
  });
  test('a citation alone proves nothing', async () => {
    const d = m.store.addDraft({ type: 'mls', purpose: 'marketing', contactId: null, propertyId: p.id, subject: '', body: 'Celebrities adore it.', citations: [{ sentence: 'Celebrities adore it.', factIds: [p.facts[0]!.id] }] });
    expect(codes(await m.desk.review(d.id))).toEqual(['untraced']);
  });
  test('no broker name, or an unconfirmed one, blocks approval', async () => {
    const v = await ad('Three bedrooms.');
    m.store.saveSettings({ brokerName: 'Something Else' });
    expect(codes(m.desk.view(m.store.getDraft(v.id)))).toContain('broker_unconfirmed');
    m.store.saveSettings({ brokerName: '' });
    expect(codes(m.desk.view(m.store.getDraft(v.id)))).toContain('broker_missing');
    expect(() => m.desk.approve(v.id, v.body)).toThrow(/broker/);
  });
  test('settings cannot be used to confirm the broker by the back door', () => {
    m.store.saveSettings({ brokerName: 'Something Else', brokerConfirmedAt: '2026-01-01' });
    expect(m.store.settings().brokerConfirmedAt).toBeNull();
  });
  test('editing an approved draft removes the approval and needs a new review', async () => {
    const v = await ad('Three bedrooms.');
    m.desk.approve(v.id, v.body);
    const e = m.desk.view(m.store.updateDraft(v.id, { body: 'Three bedrooms. Two baths.' }));
    expect(e.status).toBe('draft'); expect(e.approvedAt).toBeNull(); expect(codes(e)).toEqual(['review_needed']);
    expect(() => m.desk.release(v.id)).toThrow(/Approve/);
  });
  test('without the model, an ad waits', async () => {
    const d = m.store.addDraft({ type: 'mls', purpose: 'marketing', contactId: null, propertyId: p.id, subject: '', body: 'Three bedrooms.' });
    m.store.saveSettings({ modelUrl: 'http://127.0.0.1:9' });
    await expect(m.desk.review(d.id)).rejects.toThrow(/Ollama/);
    expect(codes(m.desk.view(d))).toEqual(['review_needed']);
  });
  test('the model can add a concern, and can’t clear one or shop for a new verdict', async () => {
    m.ollama.replies.review = (_i, n) => ({ concerns: n === 1 ? [{ quote: 'Three bedrooms', reason: 'Test', suggestion: 'x' }, { quote: 'words that are not there', reason: 'y', suggestion: 'z' }] : [] });
    const v = await ad('Three bedrooms.');
    expect(codes(v)).toEqual(['fair_housing']);
    expect(codes(await m.desk.review(v.id))).toEqual(['fair_housing']);
  });
  test('the broker is added by code to everything but MLS remarks', async () => {
    const v = await ad('Three bedrooms.', 'caption');
    m.desk.approve(v.id, v.body);
    expect(m.desk.release(v.id).text).toBe('Three bedrooms.\n\nRosa Example, Sample Oak Realty LLC');
  });
  test('MLS length and broker rules', async () => {
    m.store.saveSettings({ mlsLimit: 20 });
    expect(codes(await ad('Three bedrooms and two baths, 3 bedrooms.'))).toContain('too_long');
    m.store.saveSettings({ mlsLimit: null, mlsBrokerInRemarks: 'required' });
    expect(codes(await ad('Three bedrooms.'))).toContain('mls_broker');
  });
  test('agreement and closing dates', async () => {
    const v = await ad('Three bedrooms.');
    const at = (l: object) => { m.store.updateListing(p.id, { agreementEnd: null, closingDate: null, ...l }); return m.desk.view(m.store.getDraft(v.id)).check; };
    expect(at({ agreementEnd: '2026-01-08' }).warnings.map(w => w.code)).toContain('agreement_ending');
    expect(at({ agreementEnd: '2025-12-26' }).blocks).toEqual([]);                                       // day 10
    expect(at({ agreementEnd: '2025-12-26' }).warnings.map(w => w.code)).toContain('agreement_ended');
    expect(at({ agreementEnd: '2025-12-25' }).blocks.map(w => w.code)).toEqual(['agreement_over']);       // day 11
    expect(at({ closingDate: '2025-12-27' }).blocks).toEqual([]);
    expect(at({ closingDate: '2025-12-26' }).blocks.map(w => w.code)).toEqual(['closed_status']);
  });
  test('another broker’s listing needs permission and shows their name', async () => {
    m.store.updateListing(p.id, { otherBroker: 'Pretend Homes Inc' });
    const v = await ad('Three bedrooms.', 'caption');
    expect(codes(v)).toEqual(['other_broker']);
    m.store.updateListing(p.id, { otherBrokerPermission: true });
    const ok = m.desk.view(m.store.getDraft(v.id));
    expect(ok.check.blocks).toEqual([]); expect(ok.signature).toContain('Listed by Pretend Homes Inc');
  });
  test('approval needs the text she is looking at', async () => {
    const v = await ad('Three bedrooms.');
    expect(() => m.desk.approve(v.id, 'Something older')).toThrow(/changed/);
  });
});
