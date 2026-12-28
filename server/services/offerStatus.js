/**
 * Small rules for job offers, kept apart from the database code so they can be tested.
 */

// An offer that is still "offered" after its deadline counts as expired.
function effectiveOfferStatus(offer, now = Date.now()) {
  if (!offer) return null;
  if (offer.status === 'offered' && offer.expiryDate && new Date(offer.expiryDate).getTime() < now) {
    return 'expired';
  }
  return offer.status;
}

// What to do when a recruiter sends an offer to a student who may already have one.
//  - no offer yet: create it
//  - already accepted: leave it alone (sending again must never undo an acceptance)
//  - offered, declined or expired: update it and send it again
function offerSendAction(existing) {
  if (!existing) return 'create';
  if (existing.status === 'accepted') return 'skip';
  return 'update';
}

module.exports = { effectiveOfferStatus, offerSendAction };
