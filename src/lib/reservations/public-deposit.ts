/**
 * Pago online en reserva pública: cortes básicos y peinados simples sin cobro online.
 * En combos, si algún servicio exige pago, el turno completo va por Mercado Pago (seña 20%),
 * salvo clientas exentas (VIP / override en panel).
 *
 * Interruptor global: solo `NEXT_PUBLIC_ONLINE_DEPOSIT_ENABLED=true` cobra seña.
 * Cualquier otro valor (o ausente) confirma el turno sin Mercado Pago. Las credenciales
 * y el código de Checkout Pro quedan; reactivar es poner `true` y redesplegar.
 */
export function isPublicOnlineDepositEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ONLINE_DEPOSIT_ENABLED === "true";
}

const NO_DEPOSIT_IDS = new Set([
  "cita-diagnostico",
  "diseno-tendencias",
  // TEMP: sin seña online para test (después sacar de la lista si vuelve a cobrar)
  "puntas",
  "peinado-alisado-temporal",
  "peinado-ondas",
  // Catálogo anterior (reservas legacy)
  "corte-dama",
  "despuntado",
  "peinado-brushing",
  "peinado-ondas",
  "peinado-medio-recogido",
  "peinado-recogido",
]);

export function treatmentRequiresPublicDeposit(treatmentId: string): boolean {
  if (!isPublicOnlineDepositEnabled()) return false;
  return !NO_DEPOSIT_IDS.has(treatmentId.trim());
}

/**
 * ¿Esta reserva de la web paga seña? La usan el servidor y la pantalla de turnos.
 * - Servicios con `depositAlways` (mechas, balayage, reflejos: 50%) pagan siempre, también VIP.
 * - Si Analia marcó a la clienta con "Cobrar seña" (`manual_charge`), paga siempre: con la seña
 *   general apagada y con cualquier servicio (el motivo es que faltó, no el servicio).
 */
export function publicBookingRequiresDeposit(input: {
  treatmentIds: string[];
  depositExempt: boolean;
  depositSource: string | null | undefined;
  depositAmountArs: number;
  depositAlways?: boolean;
}): boolean {
  if (!(input.depositAmountArs > 0)) return false;
  if (input.depositAlways) return true;
  if (input.depositSource === "manual_charge") return true;
  if (input.depositExempt) return false;
  return input.treatmentIds.some((id) => treatmentRequiresPublicDeposit(id));
}
