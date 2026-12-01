"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { argentinaTodayDateKey } from "@/lib/booking/public-slot-lead";
import { depositValueFor, type DepositChoice } from "@/lib/panel/client-ficha-view";
import type { PanelClientVisit } from "@/lib/panel/client-serialize";
import { isPublicOnlineDepositEnabled } from "@/lib/reservations/public-deposit";

import { PanelClienteFichaView, type ClientInfo, type IdentityDraft } from "./panel-cliente-ficha-view";

type Props = {
  phoneDigits: string;
};

const EMPTY_DRAFT: IdentityDraft = { name: "", phone: "", birthDay: "", birthMonth: "", birthYear: "" };

export function PanelClienteFichaClient({ phoneDigits }: Props) {
  const router = useRouter();
  const [client, setClient] = useState<ClientInfo | null>(null);
  const [visits, setVisits] = useState<PanelClientVisit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [vipBusy, setVipBusy] = useState(false);
  const [vipError, setVipError] = useState<string | null>(null);
  const [depositBusy, setDepositBusy] = useState(false);
  const [depositError, setDepositError] = useState<string | null>(null);
  const [editingIdentity, setEditingIdentity] = useState(false);
  const [draft, setDraft] = useState<IdentityDraft>(EMPTY_DRAFT);
  const [identitySaving, setIdentitySaving] = useState(false);
  const [identityError, setIdentityError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/panel-turnos/clientes/${encodeURIComponent(phoneDigits)}`, {
        credentials: "same-origin",
      });
      const data = (await res.json()) as {
        client?: ClientInfo;
        visits?: PanelClientVisit[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "No se pudo cargar la ficha.");
        setClient(null);
        setVisits([]);
        return;
      }
      setClient(data.client ?? null);
      setVisits(data.visits ?? []);
    } catch {
      setError("Sin conexión. Probá de nuevo.");
    } finally {
      setLoading(false);
    }
  }, [phoneDigits]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setEditingIdentity(false);
    setIdentityError(null);
  }, [phoneDigits]);

  function startIdentityEdit() {
    if (!client) return;
    setDraft({
      name: client.customerName,
      phone: client.customerPhone,
      birthDay: client.birthDay != null ? String(client.birthDay) : "",
      birthMonth: client.birthMonth != null ? String(client.birthMonth) : "",
      birthYear: client.birthYear != null ? String(client.birthYear) : "",
    });
    setIdentityError(null);
    setEditingIdentity(true);
  }

  function cancelIdentityEdit() {
    setEditingIdentity(false);
    setIdentityError(null);
  }

  async function saveIdentity() {
    setIdentitySaving(true);
    setIdentityError(null);
    try {
      const res = await fetch(`/api/panel-turnos/clientes/${encodeURIComponent(phoneDigits)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          customerName: draft.name,
          customerPhone: draft.phone,
          birthDay: draft.birthDay === "" ? null : Number(draft.birthDay),
          birthMonth: draft.birthMonth === "" ? null : Number(draft.birthMonth),
          birthYear: draft.birthYear.trim() === "" ? null : Number(draft.birthYear.trim()),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        phoneDigits?: string;
        customerName?: string;
        customerPhone?: string;
        birthDay?: number | null;
        birthMonth?: number | null;
        birthYear?: number | null;
      };
      if (!res.ok) {
        setIdentityError(data.error ?? "No se pudieron guardar los datos.");
        return;
      }
      const nextPhone = data.phoneDigits?.trim() || phoneDigits;
      if (nextPhone !== phoneDigits) {
        router.replace(`/panel-turnos/clientes/${encodeURIComponent(nextPhone)}`);
        return;
      }
      setClient((prev) =>
        prev
          ? {
              ...prev,
              customerName: data.customerName?.trim() || prev.customerName,
              customerPhone: data.customerPhone?.trim() || prev.customerPhone,
              phoneDigits: nextPhone,
              birthDay: data.birthDay ?? null,
              birthMonth: data.birthMonth ?? null,
              birthYear: data.birthYear ?? null,
            }
          : prev,
      );
      setEditingIdentity(false);
    } catch {
      setIdentityError("Sin conexión. Probá de nuevo.");
    } finally {
      setIdentitySaving(false);
    }
  }

  function startEdit(visit: PanelClientVisit) {
    setEditingId(visit.id);
    setDraftNote(visit.technicalNote ?? "");
    setSaveError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setDraftNote("");
    setSaveError(null);
  }

  async function saveNote(visitId: string) {
    setSaving(true);
    setSaveError(null);
    try {
      const res = await fetch(`/api/panel-turnos/reservations/${encodeURIComponent(visitId)}/nota`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ note: draftNote }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setSaveError(data.error ?? "No se pudo guardar.");
        return;
      }
      setVisits((prev) =>
        prev.map((v) =>
          v.id === visitId ? { ...v, technicalNote: draftNote.trim() ? draftNote.trim() : null } : v,
        ),
      );
      setEditingId(null);
      setDraftNote("");
    } catch {
      setSaveError("Sin conexión. Probá de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  async function updateVip(vipManual: true | null) {
    setVipBusy(true);
    setVipError(null);
    try {
      const res = await fetch(`/api/panel-turnos/clientes/${encodeURIComponent(phoneDigits)}/vip`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ vipManual }),
      });
      const data = (await res.json()) as {
        error?: string;
        pastVisitCount?: number;
        isVip?: boolean;
        vipSource?: "auto" | "manual" | "none";
        vipManual?: boolean | null;
        threshold?: number;
      };
      if (!res.ok) {
        setVipError(data.error ?? "No se pudo actualizar el VIP.");
        return;
      }
      setClient((prev) =>
        prev
          ? {
              ...prev,
              visitCount: data.pastVisitCount ?? prev.visitCount,
              isVip: data.isVip,
              vipSource: data.vipSource,
              vipManual: data.vipManual ?? null,
              threshold: data.threshold ?? prev.threshold,
              // Recalcular seña en cliente: al marcar VIP, si no hay override, queda exenta.
              depositExempt:
                prev.depositExemptManual === true
                  ? true
                  : prev.depositExemptManual === false
                    ? false
                    : Boolean(data.isVip),
              depositExemptSource:
                prev.depositExemptManual === true
                  ? "manual_exempt"
                  : prev.depositExemptManual === false
                    ? "manual_charge"
                    : data.isVip
                      ? "vip"
                      : "none",
            }
          : prev,
      );
    } catch {
      setVipError("Sin conexión. Probá de nuevo.");
    } finally {
      setVipBusy(false);
    }
  }

  async function updateDepositExempt(depositExemptManual: boolean | null) {
    setDepositBusy(true);
    setDepositError(null);
    try {
      const res = await fetch(
        `/api/panel-turnos/clientes/${encodeURIComponent(phoneDigits)}/deposit-exempt`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ depositExemptManual }),
        },
      );
      const data = (await res.json()) as {
        error?: string;
        depositExempt?: boolean;
        depositExemptSource?: ClientInfo["depositExemptSource"];
        depositExemptManual?: boolean | null;
        isVip?: boolean;
      };
      if (!res.ok) {
        setDepositError(data.error ?? "No se pudo actualizar la seña.");
        return;
      }
      setClient((prev) =>
        prev
          ? {
              ...prev,
              isVip: data.isVip ?? prev.isVip,
              depositExempt: data.depositExempt,
              depositExemptSource: data.depositExemptSource,
              depositExemptManual: data.depositExemptManual ?? null,
            }
          : prev,
      );
    } catch {
      setDepositError("Sin conexión. Probá de nuevo.");
    } finally {
      setDepositBusy(false);
    }
  }

  const depositGlobalEnabled = isPublicOnlineDepositEnabled();

  return (
    <PanelClienteFichaView
      loading={loading}
      error={error}
      client={client}
      visits={visits}
      todayKey={argentinaTodayDateKey()}
      depositGlobalEnabled={depositGlobalEnabled}
      identity={{
        editing: editingIdentity,
        draft,
        saving: identitySaving,
        error: identityError,
        onStart: startIdentityEdit,
        onChange: (patch) => setDraft((prev) => ({ ...prev, ...patch })),
        onSave: () => void saveIdentity(),
        onCancel: cancelIdentityEdit,
      }}
      note={{
        editingId,
        draft: draftNote,
        saving,
        error: saveError,
        onStart: startEdit,
        onChange: setDraftNote,
        onSave: (visitId) => void saveNote(visitId),
        onCancel: cancelEdit,
      }}
      vip={{ busy: vipBusy, error: vipError, onSet: (value) => void updateVip(value) }}
      deposit={{
        busy: depositBusy,
        error: depositError,
        onChoose: (choice: DepositChoice) => void updateDepositExempt(depositValueFor(choice, depositGlobalEnabled)),
      }}
    />
  );
}
