/** Seña online vía Mercado Pago. Tasa general 20%; algunos servicios tienen la suya (ej. 50%). */

export const PUBLIC_DEPOSIT_RATE = 0.2;

export function depositAmountArs(priceFromArs: number, rate: number = PUBLIC_DEPOSIT_RATE): number {
  if (!Number.isFinite(priceFromArs) || priceFromArs <= 0) return 0;
  return Math.round(priceFromArs * rate);
}

/** Formato ARS estilo catálogo: $35.000 */
export function formatArs(amount: number): string {
  const n = Math.round(amount);
  const withDots = Math.abs(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return n < 0 ? `-$${withDots}` : `$${withDots}`;
}

/** "20%", "50%". */
export function formatDepositRate(rate: number): string {
  return `${Math.round(rate * 100)}%`;
}

export type DepositSummary = {
  priceFromArs: number;
  /** Monto de seña a cobrar en Mercado Pago. */
  depositAmountArs: number;
  /** Algún servicio del combo (o el único) tiene precio “desde”. */
  priceIsFrom: boolean;
  /** Tasa de seña si todos los servicios comparten la misma; `null` si se mezclan. */
  depositRate: number | null;
  /** Algún servicio cobra seña siempre (con la seña general apagada y también a VIP). */
  depositAlways: boolean;
};

export function summarizeDepositForTreatments(
  treatments: Array<{
    priceFromArs: number;
    priceIsFrom?: boolean;
    depositRate?: number;
    depositAlways?: boolean;
  }>,
): DepositSummary {
  const rates = treatments.map((t) => t.depositRate ?? PUBLIC_DEPOSIT_RATE);
  return {
    priceFromArs: treatments.reduce((acc, t) => acc + (t.priceFromArs || 0), 0),
    depositAmountArs: treatments.reduce(
      (acc, t, i) => acc + depositAmountArs(t.priceFromArs || 0, rates[i]),
      0,
    ),
    priceIsFrom: treatments.some((t) => t.priceIsFrom === true),
    depositRate: rates.length > 0 && rates.every((r) => r === rates[0]) ? rates[0] : null,
    depositAlways: treatments.some((t) => t.depositAlways === true),
  };
}
