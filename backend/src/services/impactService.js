const Donation = require('../models/Donation');
const Rescue = require('../models/Rescue');

async function calculateImpact(filter = {}) {
  // Find all delivered donations matching filter
  const deliveredDonations = await Donation.find({
    ...filter,
    status: 'DELIVERED'
  });

  let mealsRescued = 0;
  let foodDivertedKg = 0;
  const successfulRescues = deliveredDonations.length;

  for (const d of deliveredDonations) {
    if (d.unit === 'meals' || d.unit === 'Meals' || d.unit === 'portions') {
      mealsRescued += d.quantity;
      foodDivertedKg += Math.round(d.quantity * 0.45); // ~0.45kg per meal average
    } else if (d.unit === 'kg' || d.unit === 'Kg') {
      foodDivertedKg += d.quantity;
      mealsRescued += Math.round(d.quantity / 0.45);
    } else {
      // boxes / other
      mealsRescued += d.quantity * 2;
      foodDivertedKg += Math.round(d.quantity * 0.9);
    }
  }

  return {
    mealsRescued,
    foodDivertedKg,
    successfulRescues,
    co2EmissionsPreventedKg: Math.round(foodDivertedKg * 2.5),
    waterSavedLiters: Math.round(mealsRescued * 65)
  };
}

module.exports = {
  calculateImpact
};
