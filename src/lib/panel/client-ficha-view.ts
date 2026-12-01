import type { PanelClientVisit } from "@/lib/panel/client-serialize";

/**
 * Cuentas y textos de la ficha de la clienta en el panel. Funciones puras: reciben el "hoy"
 * del salón como `yyyy-MM-dd` (ver `argentinaTodayDateKey`).
 */

const WEEKDAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

function parseKey(dateKey: string): { y: number; m: number; d: number } | null {
  const [y, m, d] = dateKey.split("-").map((v) => Number(v));
  if (!y || !m || !d) return null;
  return { y, m, d };
}

/** Días de calendario entre dos fechas `yyyy-MM-dd` (b − a). */
function daysBetween(a: string, b: string): number | null {
  const pa = parseKey(a);
  const pb = parseKey(b);
  if (!pa || !pb) return null;
  const ms = Date.UTC(pb.y, pb.m - 1, pb.d) - Date.UTC(pa.y, pa.m - 1, pa.d);
  return Math.round(ms / 86_400_000);
}

/** "Hoy", "Ayer", "Hace 3 días", "Hace 2 semanas", "Hace 4 meses", "Hace más de un año". */
export function sinceLabel(dateKey: string, todayKey: string): string {
  const days = daysBetween(dateKey, todayKey);
  if (days == null || days <= 0) return "Hoy";
  if (days === 1) return "Ayer";
  if (days < 14) return `Hace ${days} días`;
  if (days < 60) return `Hace ${Math.floor(days / 7)} semanas`;
  if (days < 365) return `Hace ${Math.floor(days / 30)} meses`;
  const years = Math.floor(days / 365);
  return years === 1 ? "Hace más de un año" : `Hace más de ${years} años`;
}

/** "Jueves 4 de diciembre", con el año si no es el del "hoy". */
export function visitDateLabel(dateKey: string, todayKey: string): string {
  const p = parseKey(dateKey);
  if (!p) return dateKey;
  const weekday = WEEKDAYS[new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay()];
  const base = `${weekday} ${p.d} de ${MONTHS[p.m - 1]}`;
  const today = parseKey(todayKey);
  return today && today.y !== p.y ? `${base} de ${p.y}` : base;
}

export type VisitChip = { label: string; tone: "absent" | "cancelled" | "pending" };

/** Etiqueta solo cuando la visita no salió normal. "Confirmada" y "Realizada" no se muestran. */
export function visitChip(status: string): VisitChip | null {
  if (status === "no_show") return { label: "No vino", tone: "absent" };
  if (status === "cancelled") return { label: "Cancelado", tone: "cancelled" };
  if (status === "pending_payment") return { label: "Esperando pago", tone: "pending" };
  return null;
}

/** ¿Se le puede escribir una nota? No a turnos cancelados ni a los que no vino. */
export function visitAcceptsNote(status: string): boolean {
  return status !== "cancelled" && status !== "no_show";
}

export type FichaOverview = {
  /** Turnos de hoy en adelante (confirmados o esperando pago), del más cercano al más lejano. */
  upcoming: PanelClientVisit[];
  /** El resto, del más nuevo al más viejo. */
  history: PanelClientVisit[];
  /** Fecha de la última visita que sí vino (sin contar hoy si todavía no pasó). */
  lastVisitDateKey: string | null;
  noShowCount: number;
  cancelledCount: number;
};

/** `visits` llega del más nuevo al más viejo (la API ordena por `startsAt` descendente). */
export function fichaOverview(visits: PanelClientVisit[], todayKey: string): FichaOverview {
  const upcoming: PanelClientVisit[] = [];
  const history: PanelClientVisit[] = [];
  let lastVisitDateKey: string | null = null;
  let noShowCount = 0;
  let cancelledCount = 0;

  for (const v of visits) {
    const active = v.reservationStatus === "confirmed" || v.reservationStatus === "pending_payment";
    if (active && v.dateKey >= todayKey) {
      upcoming.push(v);
      continue;
    }
    history.push(v);
    if (v.reservationStatus === "no_show") noShowCount += 1;
    else if (v.reservationStatus === "cancelled") cancelledCount += 1;
    else if (
      v.reservationStatus !== "pending_payment" &&
      (lastVisitDateKey == null || v.dateKey > lastVisitDateKey)
    ) {
      lastVisitDateKey = v.dateKey;
    }
  }

  upcoming.sort((a, b) =>
    a.dateKey === b.dateKey ? a.timeLocal.localeCompare(b.timeLocal) : a.dateKey.localeCompare(b.dateKey),
  );
  return { upcoming, history, lastVisitDateKey, noShowCount, cancelledCount };
}

export type DepositChoice = "yes" | "no";

/**
 * "¿Pedir seña al reservar?" en Sí/No. Con la seña general apagada solo paga quien está marcada
 * a mano (`manual_charge`); con la seña prendida paga quien no está exenta.
 */
export function depositChoice(
  client: { depositExempt?: boolean; depositExemptSource?: string },
  globalEnabled: boolean,
): DepositChoice {
  if (client.depositExemptSource === "manual_charge") return "yes";
  if (globalEnabled && !client.depositExempt) return "yes";
  return "no";
}

/** Valor de `depositExemptManual` que se guarda al tocar Sí o No. */
export function depositValueFor(choice: DepositChoice, globalEnabled: boolean): boolean | null {
  if (choice === "yes") return false;
  return globalEnabled ? true : null;
}

/** "1 vez no vino" / "2 veces no vino". */
export function noShowLabel(count: number): string {
  return `${count} ${count === 1 ? "vez" : "veces"} no vino`;
}
