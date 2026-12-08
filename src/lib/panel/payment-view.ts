import { findSalonTreatmentById, type SalonTreatment } from "@/lib/treatments/catalog";
import { formatArs, summarizeDepositForTreatments } from "@/lib/treatments/deposit";

/**
 * Seña en el panel, en palabras de Analia: "Seña pagada: $75.000", "Falta cobrar: $75.000",
 * "Sin seña". Lo usan la tarjeta de la agenda y la ficha de la clienta.
 */

export type PanelPaymentInfo = {
  paymentStatus: string;
  /** Seña de la reserva (lo que se cobra o cobró por Mercado Pago). */
  depositAmountArs: number | null;
  /** Precio total de los servicios al reservar. */
  priceFromArs: number | null;
  /** El precio es "desde": lo que falta cobrar también. */
  priceIsFrom: boolean;
};

export type PaymentTone = "paid" | "pending" | "failed" | "refunded" | "none";

export type PaymentView = {
  label: string;
  tone: PaymentTone;
  /** "Falta cobrar: $75.000" solo cuando la seña está pagada y queda saldo. */
  balanceLabel: string | null;
};

export function paymentView(p: PanelPaymentInfo): PaymentView | null {
  const deposit = p.depositAmountArs && p.depositAmountArs > 0 ? p.depositAmountArs : null;
  switch (p.paymentStatus) {
    case "approved":
    case "simulated_paid": {
      const balance =
        deposit != null && p.priceFromArs != null && p.priceFromArs > deposit
          ? `Falta cobrar: ${p.priceIsFrom ? "desde " : ""}${formatArs(p.priceFromArs - deposit)}`
          : null;
      return {
        label: deposit != null ? `Seña pagada: ${formatArs(deposit)}` : "Seña pagada",
        tone: "paid",
        balanceLabel: balance,
      };
    }
    case "pending":
      return {
        label: deposit != null ? `Seña sin pagar: ${formatArs(deposit)}` : "Seña sin pagar",
        tone: "pending",
        balanceLabel: null,
      };
    case "failed":
      return { label: "Pago rechazado", tone: "failed", balanceLabel: null };
    case "refunded":
      return {
        label: deposit != null ? `Seña devuelta: ${formatArs(deposit)}` : "Seña devuelta",
        tone: "refunded",
        balanceLabel: null,
      };
    case "not_required":
      return { label: "Sin seña", tone: "none", balanceLabel: null };
    default:
      return null;
  }
}

/**
 * Datos de pago de una reserva guardada. Las reservas viejas no guardan el precio total:
 * se calcula con el catálogo actual.
 */
export function panelPaymentInfo(r: {
  paymentStatus: string;
  treatmentId: string;
  serviceItems?: Array<{ treatmentId: string }>;
  priceFromArs?: number;
  depositAmountArs?: number;
  depositPriceIsFrom?: boolean;
}): PanelPaymentInfo {
  let price = typeof r.priceFromArs === "number" ? r.priceFromArs : null;
  let priceIsFrom = r.depositPriceIsFrom === true;
  if (price == null) {
    const ids = r.serviceItems?.length ? r.serviceItems.map((s) => s.treatmentId) : [r.treatmentId];
    const treatments = ids
      .map((id) => findSalonTreatmentById(id))
      .filter((t): t is SalonTreatment => Boolean(t));
    if (treatments.length === ids.length) {
      const summary = summarizeDepositForTreatments(treatments);
      price = summary.priceFromArs;
      priceIsFrom = priceIsFrom || summary.priceIsFrom;
    }
  }
  return {
    paymentStatus: r.paymentStatus,
    depositAmountArs: typeof r.depositAmountArs === "number" ? r.depositAmountArs : null,
    priceFromArs: price,
    priceIsFrom,
  };
}
