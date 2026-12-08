"use client";

import {
  AlertTriangle,
  Cake,
  CalendarClock,
  ChevronLeft,
  Eye,
  EyeOff,
  FileText,
  History,
  MessageCircle,
  Pencil,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import {
  panelCard,
  panelContainer,
  panelPage,
} from "@/components/panel/panel-ui";
import {
  depositChoice,
  fichaOverview,
  noShowLabel,
  sinceLabel,
  visitAcceptsNote,
  visitChip,
  visitDateLabel,
  type DepositChoice,
  type VisitChip,
} from "@/lib/panel/client-ficha-view";
import type { PanelClientVisit } from "@/lib/panel/client-serialize";
import { paymentView, type PaymentTone } from "@/lib/panel/payment-view";
import {
  BIRTH_MONTH_OPTIONS,
  ageAsOfToday,
  formatBirthdayDate,
} from "@/lib/vip/client-birthday";

export type ClientInfo = {
  phoneDigits: string;
  customerName: string;
  customerPhone: string;
  visitCount: number;
  isVip?: boolean;
  vipSource?: "auto" | "manual" | "none";
  vipManual?: boolean | null;
  threshold?: number;
  depositExempt?: boolean;
  depositExemptSource?: "vip" | "manual_exempt" | "manual_charge" | "none";
  depositExemptManual?: boolean | null;
  birthDay?: number | null;
  birthMonth?: number | null;
  birthYear?: number | null;
};

export type IdentityDraft = {
  name: string;
  phone: string;
  birthDay: string;
  birthMonth: string;
  birthYear: string;
};

export type PanelClienteFichaViewProps = {
  loading: boolean;
  error: string | null;
  client: ClientInfo | null;
  visits: PanelClientVisit[];
  /** "Hoy" del salón, `yyyy-MM-dd`. */
  todayKey: string;
  depositGlobalEnabled: boolean;
  identity: {
    editing: boolean;
    draft: IdentityDraft;
    saving: boolean;
    error: string | null;
    onStart: () => void;
    onChange: (patch: Partial<IdentityDraft>) => void;
    onSave: () => void;
    onCancel: () => void;
  };
  note: {
    editingId: string | null;
    draft: string;
    saving: boolean;
    error: string | null;
    onStart: (visit: PanelClientVisit) => void;
    onChange: (text: string) => void;
    onSave: (visitId: string) => void;
    onCancel: () => void;
  };
  vip: {
    busy: boolean;
    error: string | null;
    onSet: (vipManual: true | null) => void;
  };
  deposit: {
    busy: boolean;
    error: string | null;
    onChoose: (choice: DepositChoice) => void;
  };
};

const H2 = "font-montserrat text-[19px] font-bold text-gray-900";
const LABEL = "block text-[15px] font-semibold text-gray-800";
const INPUT =
  "mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3 py-3 text-[16px] text-gray-900 outline-none placeholder:text-gray-500 focus:border-[#7da3c4]";
const PRIMARY_BTN =
  "flex h-12 flex-1 cursor-pointer items-center justify-center rounded-full bg-gray-900 px-4 text-[16px] font-semibold text-white transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60";
const SECONDARY_BTN =
  "flex h-12 flex-1 cursor-pointer items-center justify-center rounded-full border border-gray-300 bg-white px-4 text-[16px] font-semibold text-gray-800 disabled:cursor-not-allowed disabled:opacity-60";
const SMALL_BTN =
  "inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-gray-300 bg-white px-4 text-[15px] font-semibold text-gray-800 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60";
const ALERT = "text-[16px] font-medium text-red-700";

const CHIP_TONE: Record<VisitChip["tone"], string> = {
  absent: "bg-amber-100 text-amber-900",
  cancelled: "bg-gray-200 text-gray-800",
  pending: "bg-sky-100 text-sky-900",
};

function whatsAppChatUrl(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10) return null;
  return `https://wa.me/${digits}`;
}

function birthdayLine(client: ClientInfo): string | null {
  if (client.birthDay == null || client.birthMonth == null) return null;
  const date = formatBirthdayDate(client.birthDay, client.birthMonth);
  const age = ageAsOfToday({
    birthDay: client.birthDay,
    birthMonth: client.birthMonth,
    birthYear: client.birthYear ?? null,
  });
  return age == null
    ? `Cumple el ${date}`
    : `Cumple el ${date} · ${age} ${age === 1 ? "año" : "años"}`;
}

/** Título de sección con un ícono suave: separa Próximo turno, Visitas y Opciones sin recargar. */
function SectionTitle({
  id,
  icon: Icon,
  children,
}: {
  id: string;
  icon: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <h2 id={id} className={`${H2} flex items-center gap-2.5`}>
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#7da3c4]/25 text-[#24465f]"
      >
        <Icon className="h-[18px] w-[18px]" strokeWidth={2.2} />
      </span>
      {children}
    </h2>
  );
}

const PAYMENT_TONE: Record<PaymentTone, string> = {
  paid: "bg-emerald-100 text-emerald-900",
  pending: "bg-amber-100 text-amber-900",
  failed: "bg-red-100 text-red-900",
  refunded: "bg-purple-100 text-purple-900",
  none: "bg-gray-200 text-gray-800",
};

/**
 * Seña del turno. "Sin seña" no se muestra para no llenar la ficha; solo cuando hubo seña.
 * El "Falta cobrar" se omite en turnos cancelados.
 */
function PaymentLine({ visit }: { visit: PanelClientVisit }) {
  const pay = visit.payment ? paymentView(visit.payment) : null;
  if (!pay || pay.tone === "none") return null;
  const showBalance = pay.balanceLabel && visit.reservationStatus !== "cancelled";
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      <span
        className={`inline-flex rounded-full px-2.5 py-0.5 text-[15px] font-semibold ${PAYMENT_TONE[pay.tone]}`}
      >
        {pay.label}
      </span>
      {showBalance ? (
        <span className="inline-flex rounded-full bg-gray-900 px-2.5 py-0.5 text-[15px] font-semibold text-white">
          {pay.balanceLabel}
        </span>
      ) : null}
    </div>
  );
}

function Chip({ chip }: { chip: VisitChip }) {
  return (
    <span
      className={`inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-[15px] font-semibold ${CHIP_TONE[chip.tone]}`}
    >
      {chip.label}
    </span>
  );
}

export function PanelClienteFichaView(props: PanelClienteFichaViewProps) {
  const { loading, error, client } = props;

  return (
    <div className={`${panelPage} bg-[#F0F1F3]`}>
      <div className={`${panelContainer} space-y-8 pt-4 pb-10`}>
        <Link
          href="/panel-turnos/clientes"
          className="-ml-2 inline-flex h-11 items-center gap-1 rounded-full px-2 text-[16px] font-semibold text-gray-800"
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={2.2} aria-hidden />
          Clientas
        </Link>

        {loading ? (
          <p className="py-8 text-center text-[16px] text-gray-700">
            Cargando…
          </p>
        ) : error ? (
          <p
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-[16px] text-red-800"
          >
            {error}
          </p>
        ) : client ? (
          <FichaBody {...props} client={client} />
        ) : null}
      </div>
    </div>
  );
}

function FichaBody(props: PanelClienteFichaViewProps & { client: ClientInfo }) {
  const { visits, todayKey } = props;
  const [showCancelled, setShowCancelled] = useState(false);
  const overview = fichaOverview(visits, todayKey);
  const shownHistory = showCancelled
    ? overview.history
    : overview.history.filter((v) => v.reservationStatus !== "cancelled");

  return (
    <>
      <ClientCard
        {...props}
        lastVisitDateKey={overview.lastVisitDateKey}
        noShowCount={overview.noShowCount}
      />

      {overview.upcoming.length > 0 ? (
        <section aria-labelledby="ficha-proximo" className="space-y-3">
          <SectionTitle id="ficha-proximo" icon={CalendarClock}>
            {overview.upcoming.length === 1
              ? "Próximo turno"
              : "Próximos turnos"}
          </SectionTitle>
          {overview.upcoming.map((visit) => (
            <article
              key={visit.id}
              className={`${panelCard} border-2 border-[#7da3c4] p-4`}
            >
              <h3 className="text-[17px] font-semibold text-gray-900">
                {visitDateLabel(visit.dateKey, todayKey)}
              </h3>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <p className="text-[16px] text-gray-800">
                  {visit.timeLocal} · {visit.treatmentName}
                </p>
                {visitChip(visit.reservationStatus) ? (
                  <Chip chip={visitChip(visit.reservationStatus)!} />
                ) : null}
              </div>
              <PaymentLine visit={visit} />
            </article>
          ))}
        </section>
      ) : null}

      {overview.history.length > 0 ? (
        <section aria-labelledby="ficha-visitas" className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <SectionTitle id="ficha-visitas" icon={History}>
              Visitas
            </SectionTitle>
            {overview.cancelledCount > 0 ? (
              <button
                type="button"
                aria-pressed={showCancelled}
                onClick={() => setShowCancelled((v) => !v)}
                className={SMALL_BTN}
              >
                {showCancelled ? (
                  <EyeOff className="h-4 w-4" strokeWidth={2} aria-hidden />
                ) : (
                  <Eye className="h-4 w-4" strokeWidth={2} aria-hidden />
                )}
                {showCancelled
                  ? "Ocultar canceladas"
                  : `${overview.cancelledCount} ${overview.cancelledCount === 1 ? "cancelada" : "canceladas"}`}
              </button>
            ) : null}
          </div>
          {shownHistory.map((visit) => (
            <VisitCard key={visit.id} visit={visit} {...props} />
          ))}
        </section>
      ) : null}

      <OptionsCard {...props} />
    </>
  );
}

function ClientCard(
  props: PanelClienteFichaViewProps & {
    client: ClientInfo;
    lastVisitDateKey: string | null;
    noShowCount: number;
  },
) {
  const { client, identity, todayKey, lastVisitDateKey, noShowCount } = props;
  const waUrl = whatsAppChatUrl(client.customerPhone);
  const birthday = birthdayLine(client);
  const paysDeposit =
    depositChoice(client, props.depositGlobalEnabled) === "yes";

  if (identity.editing) {
    return <IdentityForm {...props} />;
  }

  const stats: Array<{ value: string; label: string }> = [];
  if (client.visitCount > 0) {
    stats.push({
      value: String(client.visitCount),
      label: client.visitCount === 1 ? "visita" : "visitas",
    });
  }
  if (lastVisitDateKey) {
    stats.push({
      value: sinceLabel(lastVisitDateKey, todayKey),
      label: "última visita",
    });
  }

  return (
    <section
      aria-label="Datos de la clienta"
      className={`${panelCard} @container space-y-4 p-5`}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="hidden size-14 shrink-0 items-center justify-center rounded-full @[18rem]:flex bg-[#7da3c4] font-montserrat text-[24px] font-bold text-white"
        >
          {client.customerName.trim().charAt(0).toUpperCase() || "?"}
        </span>
        <div className="min-w-0 flex-1 pt-1">
          <h1 className="font-montserrat text-[22px] leading-tight font-bold break-words text-gray-900">
            {client.customerName}
          </h1>
          {client.isVip || paysDeposit ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {client.isVip ? (
                <span className="rounded-full bg-[#7da3c4]/20 px-2.5 py-0.5 text-[15px] font-semibold text-[#24465f]">
                  VIP
                </span>
              ) : null}
              {paysDeposit ? (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[15px] font-semibold text-amber-900">
                  Paga seña
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
        <button
          type="button"
          onClick={identity.onStart}
          aria-label="Editar datos"
          className={SMALL_BTN}
        >
          <Pencil className="h-4 w-4" strokeWidth={2} aria-hidden />
          <span className="hidden @[19rem]:inline">Editar</span>
        </button>
      </div>

      {stats.length > 0 ? (
        <div className="grid grid-cols-2 gap-3">
          {stats.map((s) => (
            <div key={s.label} className="rounded-2xl bg-gray-100 px-3 py-3">
              <p className="font-montserrat text-[20px] leading-tight font-bold text-gray-900">
                {s.value}
              </p>
              <p className="mt-0.5 text-[15px] text-gray-700">{s.label}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[16px] text-gray-800">Todavía no vino al salón.</p>
      )}

      {noShowCount > 0 ? (
        <p className="flex items-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-[16px] font-semibold text-amber-900">
          <AlertTriangle
            className="h-5 w-5 shrink-0"
            strokeWidth={2}
            aria-hidden
          />
          {noShowLabel(noShowCount)}
        </p>
      ) : null}

      {birthday ? (
        <p className="flex items-center gap-2 text-[16px] text-gray-800">
          <Cake
            className="h-5 w-5 shrink-0 text-gray-700"
            strokeWidth={2}
            aria-hidden
          />
          {birthday}
        </p>
      ) : null}

      {identity.error ? (
        <p role="alert" className={ALERT}>
          {identity.error}
        </p>
      ) : null}

      {waUrl ? (
        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#1A7A3A] text-[16px] font-semibold text-white transition active:scale-[0.98]"
        >
          <MessageCircle className="h-5 w-5" strokeWidth={2} aria-hidden />
          Escribir por WhatsApp
        </a>
      ) : null}
    </section>
  );
}

function IdentityForm({ identity }: PanelClienteFichaViewProps) {
  const { draft, onChange } = identity;
  return (
    <section
      aria-label="Editar datos de la clienta"
      className={`${panelCard} space-y-4 p-5`}
    >
      <h2 className={H2}>Editar datos</h2>
      <div>
        <label htmlFor="client-name" className={LABEL}>
          Nombre
        </label>
        <input
          id="client-name"
          type="text"
          value={draft.name}
          onChange={(e) => onChange({ name: e.target.value })}
          autoComplete="name"
          className={INPUT}
        />
      </div>
      <div>
        <label htmlFor="client-phone" className={LABEL}>
          WhatsApp
        </label>
        <input
          id="client-phone"
          type="tel"
          value={draft.phone}
          onChange={(e) => onChange({ phone: e.target.value })}
          autoComplete="tel"
          inputMode="tel"
          className={INPUT}
        />
      </div>
      <fieldset>
        <legend className={LABEL}>Cumpleaños</legend>
        <div className="mt-1.5 grid grid-cols-3 gap-2">
          <label className="sr-only" htmlFor="client-birth-day">
            Día
          </label>
          <select
            id="client-birth-day"
            value={draft.birthDay}
            onChange={(e) => onChange({ birthDay: e.target.value })}
            className={`${INPUT} mt-0`}
          >
            <option value="">Día</option>
            {Array.from({ length: 31 }, (_, i) => String(i + 1)).map((day) => (
              <option key={day} value={day}>
                {day}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="client-birth-month">
            Mes
          </label>
          <select
            id="client-birth-month"
            value={draft.birthMonth}
            onChange={(e) => onChange({ birthMonth: e.target.value })}
            className={`${INPUT} mt-0`}
          >
            <option value="">Mes</option>
            {BIRTH_MONTH_OPTIONS.map((month) => (
              <option key={month.value} value={month.value}>
                {month.label}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="client-birth-year">
            Año (opcional)
          </label>
          <input
            id="client-birth-year"
            type="text"
            inputMode="numeric"
            value={draft.birthYear}
            onChange={(e) =>
              onChange({
                birthYear: e.target.value.replace(/\D/g, "").slice(0, 4),
              })
            }
            placeholder="Año"
            autoComplete="bday-year"
            className={`${INPUT} mt-0`}
          />
        </div>
        <p className="mt-2 text-[15px] text-gray-700">
          El año no hace falta. Para borrarlo, dejá Día y Mes vacíos.
        </p>
      </fieldset>
      {identity.error ? (
        <p role="alert" className={ALERT}>
          {identity.error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={identity.saving}
          onClick={identity.onSave}
          className={PRIMARY_BTN}
        >
          {identity.saving ? "Guardando…" : "Guardar"}
        </button>
        <button
          type="button"
          disabled={identity.saving}
          onClick={identity.onCancel}
          className={SECONDARY_BTN}
        >
          Cancelar
        </button>
      </div>
    </section>
  );
}

function VisitCard({
  visit,
  note,
  todayKey,
}: PanelClienteFichaViewProps & { visit: PanelClientVisit }) {
  const chip = visitChip(visit.reservationStatus);
  const isEditing = note.editingId === visit.id;
  const canNote = visitAcceptsNote(visit.reservationStatus);

  return (
    <article className={`${panelCard} p-4`}>
      <h3 className="text-[17px] font-semibold text-gray-900">
        {visitDateLabel(visit.dateKey, todayKey)}
      </h3>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <p className="text-[16px] text-gray-800">
          {visit.timeLocal} · {visit.treatmentName}
        </p>
        {chip ? <Chip chip={chip} /> : null}
      </div>
      <PaymentLine visit={visit} />

      {!isEditing && visit.technicalNote ? (
        <div className="mt-3 rounded-xl bg-[#7da3c4]/12 px-3 py-3">
          <p className="mb-1 flex items-center gap-1.5 text-[15px] font-semibold text-[#24465f]">
            <FileText className="h-4 w-4" strokeWidth={2} aria-hidden />
            Nota
          </p>
          <p className="text-[16px] leading-relaxed whitespace-pre-wrap text-gray-900">
            {visit.technicalNote}
          </p>
        </div>
      ) : null}

      {isEditing ? (
        <div className="mt-3 space-y-3">
          <label htmlFor={`note-${visit.id}`} className={LABEL}>
            Nota de la visita
          </label>
          <textarea
            id={`note-${visit.id}`}
            value={note.draft}
            onChange={(e) => note.onChange(e.target.value)}
            rows={5}
            autoFocus
            placeholder="Ej: color 20% rojo suave, oxidante 20 vol, 35 min…"
            className={`${INPUT} min-h-[120px] resize-y`}
          />
          {note.error ? (
            <p role="alert" className={ALERT}>
              {note.error}
            </p>
          ) : null}
          <div className="flex gap-2">
            <button
              type="button"
              disabled={note.saving}
              onClick={() => note.onSave(visit.id)}
              className={PRIMARY_BTN}
            >
              {note.saving ? "Guardando…" : "Guardar"}
            </button>
            <button
              type="button"
              disabled={note.saving}
              onClick={note.onCancel}
              className={SECONDARY_BTN}
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : canNote ? (
        <button
          type="button"
          onClick={() => note.onStart(visit)}
          className={`${SMALL_BTN} mt-3`}
        >
          <Pencil className="h-4 w-4" strokeWidth={2} aria-hidden />
          {visit.technicalNote ? "Editar nota" : "Agregar nota"}
        </button>
      ) : null}
    </article>
  );
}

function OptionsCard({
  client,
  vip,
  deposit,
  depositGlobalEnabled,
}: PanelClienteFichaViewProps & { client: ClientInfo }) {
  const threshold = client.threshold ?? 10;
  const remaining = Math.max(0, threshold - client.visitCount);
  const choice = depositChoice(client, depositGlobalEnabled);

  let vipText: string;
  let vipAction: { label: string; value: true | null } | null = null;
  if (client.vipManual === true) {
    vipText = "Sí, la elegiste vos.";
    vipAction = { label: "Quitar VIP", value: null };
  } else if (client.isVip) {
    vipText = `Sí, por sus ${client.visitCount} visitas.`;
  } else {
    vipText =
      remaining === 1
        ? "Le falta 1 visita."
        : `Le faltan ${remaining} visitas.`;
    vipAction = { label: "Hacer VIP", value: true };
  }

  return (
    <section aria-labelledby="ficha-opciones" className="space-y-3">
      <SectionTitle id="ficha-opciones" icon={SlidersHorizontal}>
        Opciones
      </SectionTitle>
      <div className={`${panelCard} divide-y divide-gray-200 px-5`}>
        <div className="py-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[17px] font-semibold text-gray-900">
                Clienta VIP
              </p>
              <p className="mt-0.5 text-[16px] text-gray-700">{vipText}</p>
            </div>
            {vipAction ? (
              <button
                type="button"
                disabled={vip.busy}
                onClick={() => vip.onSet(vipAction.value)}
                className={SMALL_BTN}
              >
                {vip.busy ? "Guardando…" : vipAction.label}
              </button>
            ) : null}
          </div>
          {vip.error ? (
            <p role="alert" className={`${ALERT} mt-2`}>
              {vip.error}
            </p>
          ) : null}
        </div>

        <div className="py-4">
          <p
            id="ficha-sena"
            className="text-[17px] font-semibold text-gray-900"
          >
            Pedir seña al reservar
          </p>
          <div
            role="group"
            aria-labelledby="ficha-sena"
            className="mt-3 grid grid-cols-2 gap-2"
          >
            {(["yes", "no"] as const).map((option) => {
              const selected = choice === option;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={selected}
                  disabled={deposit.busy}
                  onClick={() => {
                    if (!selected) deposit.onChoose(option);
                  }}
                  className={`flex h-12 cursor-pointer items-center justify-center rounded-full text-[16px] font-semibold transition disabled:cursor-wait ${
                    selected
                      ? "bg-gray-900 text-white"
                      : "border border-gray-300 bg-white text-gray-800"
                  }`}
                >
                  {option === "yes" ? "Sí" : "No"}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[15px] text-gray-700" aria-live="polite">
            {deposit.busy
              ? "Guardando…"
              : choice === "yes"
                ? "Paga seña por Mercado Pago cuando reserva por la web."
                : "Reserva por la web sin pagar."}
          </p>
          {deposit.error ? (
            <p role="alert" className={`${ALERT} mt-2`}>
              {deposit.error}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
