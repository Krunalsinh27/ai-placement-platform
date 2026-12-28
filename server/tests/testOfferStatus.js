const assert = require('assert');
const { effectiveOfferStatus, offerSendAction } = require('../services/offerStatus');

const now = new Date('2026-12-27T10:00:00Z').getTime();
const past = '2026-12-20T00:00:00Z';
const future = '2027-01-05T00:00:00Z';

assert.strictEqual(effectiveOfferStatus(null, now), null);
assert.strictEqual(effectiveOfferStatus({ status: 'offered', expiryDate: future }, now), 'offered');
assert.strictEqual(effectiveOfferStatus({ status: 'offered', expiryDate: past }, now), 'expired');
assert.strictEqual(effectiveOfferStatus({ status: 'accepted', expiryDate: past }, now), 'accepted');
assert.strictEqual(effectiveOfferStatus({ status: 'declined', expiryDate: past }, now), 'declined');

assert.strictEqual(offerSendAction(null), 'create');
assert.strictEqual(offerSendAction({ status: 'accepted' }), 'skip');
assert.strictEqual(offerSendAction({ status: 'offered' }), 'update');
assert.strictEqual(offerSendAction({ status: 'declined' }), 'update');
assert.strictEqual(offerSendAction({ status: 'expired' }), 'update');
console.log('offer status tests passed');
