const Driver = require('../models/Driver');

/**
 * Finds nearby available drivers to send a pickup request to.
 * Does NOT assign or mark any driver BUSY — a driver must accept first.
 */
async function findNearbyAvailableDrivers(pickupLocation, maxDistanceMeters = 25000, limit = 5) {
  const pickupCoords = pickupLocation?.coordinates;
  const hasValidCoords = Array.isArray(pickupCoords) && pickupCoords.length === 2 &&
    !isNaN(pickupCoords[0]) && !isNaN(pickupCoords[1]);

  if (hasValidCoords) {
    try {
      const nearby = await Driver.find({
        availability: 'AVAILABLE',
        activeDonationId: null,
        location: {
          $near: {
            $geometry: {
              type: 'Point',
              coordinates: [Number(pickupCoords[0]), Number(pickupCoords[1])]
            },
            $maxDistance: maxDistanceMeters
          }
        }
      }).limit(limit);

      if (nearby.length > 0) return nearby;
    } catch (geoErr) {
      console.warn('[Driver Request geo query fallback]', geoErr.message);
    }
  }

  // Fallback: return any currently available idle drivers
  return Driver.find({
    availability: 'AVAILABLE',
    activeDonationId: null
  }).limit(limit);
}

module.exports = {
  findNearbyAvailableDrivers
};
