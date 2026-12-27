const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { centsFromRand, randFromCents, formatRand } = require('../payments/money');

describe('money', () => {
  it('converts rand strings to cents without floats', () => {
    assert.equal(centsFromRand('510'), 51000);
    assert.equal(centsFromRand('510.00'), 51000);
    assert.equal(centsFromRand('29.97'), 2997);
    assert.equal(randFromCents(51000), '510.00');
    assert.equal(formatRand(3000), 'R30.00');
  });
});
