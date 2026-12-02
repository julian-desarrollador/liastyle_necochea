/** Servicios que no se combinan con otros en un mismo turno. */
export const SOLO_COMBO_TREATMENT_IDS = new Set([
  "servicio-completo",
  "alisado-vegano-corto",
  "alisado-vegano-medio",
  "alisado-vegano-largo",
  "permanente-corto",
  "permanente-medio",
  "permanente-largo",
  "balayage-corto",
  "balayage-medio",
  "balayage-largo",
  "mechas-papel-corto",
  "mechas-papel-medio",
  "mechas-papel-largo",
  "reflejos-gorra-corto",
  "reflejos-gorra-medio",
  "reflejos-gorra-largo",
  "cita-diagnostico",
]);

/** Aviso cuando se intenta combinar un servicio que va solo en el turno. */
export function soloTreatmentMessage(id: string): string {
  if (id === "cita-diagnostico") {
    return "La cita diagnóstico se reserva sola. Si querés otro servicio, sacá un turno aparte.";
  }
  if (id.startsWith("alisado-vegano")) {
    return "El alisado vegano no se puede combinar con otros servicios en el mismo turno.";
  }
  if (id.startsWith("permanente-")) {
    return "El permanente no se puede combinar con otros servicios en el mismo turno.";
  }
  if (id.startsWith("balayage") || id.startsWith("mechas-papel") || id.startsWith("reflejos-gorra")) {
    return "Mechas, balayage y reflejos se reservan solos, sin otros servicios en el mismo turno.";
  }
  return "Este servicio no se puede combinar con otros en el mismo turno.";
}

export function isSoloComboTreatmentId(id: string): boolean {
  return SOLO_COMBO_TREATMENT_IDS.has(id.trim());
}

export function comboIncludesSoloTreatment(ids: string[]): boolean {
  return ids.some((id) => isSoloComboTreatmentId(id));
}

/** `null` si el combo es válido; mensaje de error si no. */
export function validateServiceCombo(serviceIds: string[]): string | null {
  const unique = [...new Set(serviceIds.map((s) => s.trim()).filter(Boolean))];
  if (unique.length > 4) return "Podés combinar hasta 4 servicios por turno.";

  const soloIds = unique.filter((id) => isSoloComboTreatmentId(id));
  if (soloIds.length > 0 && unique.length > 1) {
    return soloTreatmentMessage(soloIds[0]);
  }

  const keratinaIdx = unique.indexOf("keratina");
  if (keratinaIdx >= 0 && keratinaIdx !== unique.length - 1) {
    return "Keratina solo se puede combinar si queda al final del turno.";
  }

  return null;
}
