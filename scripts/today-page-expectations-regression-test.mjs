import assert from 'node:assert/strict';
import { todayPageProblems } from './today-page-expectations.mjs';

const lead = { top: 300 };
const card = { top: 600 };
const subscription = { top: 900 };
const problems = (layout, count) => todayPageProblems({ primaryFacet: null, firstFacetCard: null, subscription, ...layout }, count);

assert.deepEqual(problems({}, 0), [], 'a day with no events publishes');
assert.deepEqual(problems({ primaryFacet: lead }, 1), [], 'a day with exactly one event publishes');
assert.deepEqual(problems({ primaryFacet: lead, firstFacetCard: card }, 3), []);
assert.equal(problems({}, 1).length, 2, 'one event and no lead is still refused');
assert.equal(problems({ primaryFacet: lead }, 3).length, 1, 'several events and no list is still refused');
assert.equal(problems({ primaryFacet: lead, firstFacetCard: { top: 950 } }, 3).length, 1, 'subscription above results is still refused');
assert.equal(problems({ primaryFacet: lead }, 0).length, 1, 'a lead event on an empty day is refused');

console.log('today-page-expectations-regression-test: ok');
