import Decimal from 'decimal.js';

// Configure precision for enterprise financial calculations
Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

export function toMoney(val) {
  return new Decimal(val || 0).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}

export function toQty(val) {
  return new Decimal(val || 0).toDecimalPlaces(3, Decimal.ROUND_HALF_UP).toNumber();
}

/**
 * Calculates item totals and GST accurately based on whether transaction is intra-state or inter-state.
 * State code 29 is Karnataka (Trivector Solutions home state).
 */
export function calculateLineGst({ quantity, unitPrice, discountPct = 0, gstRate = 18, isInterState = false }) {
  const qty = new Decimal(quantity || 0);
  const price = new Decimal(unitPrice || 0);
  const discPct = new Decimal(discountPct || 0);
  const rate = new Decimal(gstRate || 0);

  const rawTotal = qty.mul(price);
  const discountAmount = rawTotal.mul(discPct).div(100);
  const taxableValue = rawTotal.sub(discountAmount);

  const totalGst = taxableValue.mul(rate).div(100);
  let cgst = new Decimal(0);
  let sgst = new Decimal(0);
  let igst = new Decimal(0);

  if (isInterState) {
    igst = totalGst;
  } else {
    cgst = totalGst.div(2);
    sgst = totalGst.div(2);
  }

  const lineTotal = taxableValue.add(totalGst);

  return {
    rawTotal: rawTotal.toDecimalPlaces(2).toNumber(),
    discountAmount: discountAmount.toDecimalPlaces(2).toNumber(),
    taxableValue: taxableValue.toDecimalPlaces(2).toNumber(),
    gstRate: rate.toNumber(),
    cgstAmount: cgst.toDecimalPlaces(2).toNumber(),
    sgstAmount: sgst.toDecimalPlaces(2).toNumber(),
    igstAmount: igst.toDecimalPlaces(2).toNumber(),
    taxTotal: totalGst.toDecimalPlaces(2).toNumber(),
    lineTotal: lineTotal.toDecimalPlaces(2).toNumber()
  };
}
