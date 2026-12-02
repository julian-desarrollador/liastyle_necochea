import { NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { parseCreateReservationBody } from "@/lib/reservations/parse-body";
import { resolveDepositExemptForPhone } from "@/lib/reservations/deposit-exempt";
import { publicBookingRequiresDeposit } from "@/lib/reservations/public-deposit";
import { findSalonTreatmentById, type SalonTreatment } from "@/lib/treatments/catalog";
import { summarizeDepositForTreatments } from "@/lib/treatments/deposit";
import {
  insertPendingReservation,
  insertPublicConfirmedReservationWithoutPayment,
} from "@/lib/reservations/service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const parsed = parseCreateReservationBody(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.message }, { status: 400 });
  }

  try {
    const db = await getDb();
    const ids = (parsed.value.serviceIds ?? []).map((v) => v.trim()).filter(Boolean);
    const normalizedIds = ids.length > 0 ? ids : [parsed.value.treatmentId.trim()];
    if (normalizedIds.length === 0 || normalizedIds.some((id) => !findSalonTreatmentById(id))) {
      return NextResponse.json({ error: "Tratamiento inválido.", code: "INVALID_TREATMENT" }, { status: 400 });
    }
    const depositStatus = await resolveDepositExemptForPhone(db, parsed.value.customerPhone);
    const deposit = summarizeDepositForTreatments(
      normalizedIds
        .map((id) => findSalonTreatmentById(id))
        .filter((t): t is SalonTreatment => Boolean(t)),
    );
    const needsDeposit = publicBookingRequiresDeposit({
      treatmentIds: normalizedIds,
      depositExempt: depositStatus.depositExempt,
      depositSource: depositStatus.source,
      depositAmountArs: deposit.depositAmountArs,
      depositAlways: deposit.depositAlways,
    });

    if (needsDeposit) {
      const result = await insertPendingReservation(db, parsed.value);
      if ("error" in result) {
        const status = result.code === "SLOT_TAKEN" ? 409 : 400;
        return NextResponse.json({ error: result.error, code: result.code }, { status });
      }
      return NextResponse.json(
        {
          id: result.id,
          checkoutToken: result.checkoutToken,
          externalReference: result.externalReference,
          bookingMode: "pending_payment" as const,
          depositAmountArs: result.depositAmountArs,
          depositPriceIsFrom: result.depositPriceIsFrom,
        },
        { status: 201 },
      );
    }

    const result = await insertPublicConfirmedReservationWithoutPayment(db, parsed.value);
    if ("error" in result) {
      const status = result.code === "SLOT_TAKEN" ? 409 : 400;
      return NextResponse.json({ error: result.error, code: result.code }, { status });
    }
    return NextResponse.json(
      {
        id: result.id,
        externalReference: result.externalReference,
        bookingMode: "confirmed" as const,
        depositAmountArs: result.depositAmountArs,
        depositPriceIsFrom: result.depositPriceIsFrom,
        depositExempt: depositStatus.depositExempt,
        depositExemptSource: depositStatus.source,
      },
      { status: 201 },
    );
  } catch (e) {
    console.error("[api/reservations/pending POST]", e);
    return NextResponse.json(
      { error: "No se pudo crear la reserva pendiente. Probá de nuevo en unos minutos." },
      { status: 500 },
    );
  }
}
