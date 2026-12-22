"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { notify } from "@/lib/status";
import { kindOf } from "@/lib/kinds";
import { SRC_FIELDS, hasSource, type SourceGroup, type Source } from "@/lib/source";
import SourceFields from "@/components/SourceFields";

// ที่มาของเสารื้อถอน/หมดอายุ/หัก (แยกเป็นชุด) — กด ✏️ เพื่อแก้ไข/เพิ่มที่มา
export default function SourceGroups({ groups, migrated = true, title = "ที่มาของเสา" }: { groups: SourceGroup[]; migrated?: boolean; title?: string }) {
  const router = useRouter();
  const [edit, setEdit] = useState<string | null>(null);
  const [val, setVal] = useState<Source>({ job: "", wbs: "", network: "", doc: "", note: "" });
  const [busy, setBusy] = useState(false);
  if (!migrated) return <p className="rounded-lg bg-orange-50 p-2 text-xs text-orange-700">ยังไม่ได้รัน migration_015_pole_source.sql ใน Supabase จึงยังบันทึก/แสดงที่มาไม่ได้</p>;
  if (groups.length === 0) return null;

  async function save(g: SourceGroup) {
    setBusy(true); notify("กำลังบันทึกที่มา...");
    try {
      await api("/api/poles/source", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: g.ids, source: val }) });
      setEdit(null); router.refresh(); notify(`✅ บันทึกที่มาของเสา ${g.ids.length} ต้นแล้ว`);
    } catch (e: any) { notify("❌ " + e.message); }
    setBusy(false);
  }

  return (
    <div className="mt-3 space-y-2">
      <div className="text-sm font-semibold text-slate-700">{title}</div>
      {groups.map((g) => {
        const k = kindOf(g.kind);
        return (
          <div key={g.key} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded px-2 py-0.5 text-xs font-medium ${k.cls}`}>{k.label}</span>
              {g.sizeName && <span className="chip">{g.sizeName}</span>}
              <span className="text-slate-500">{g.ids.length} ต้น</span>
              <button type="button" className="ml-auto text-sm text-brand underline" onClick={() => { setEdit(edit === g.key ? null : g.key); setVal({ ...g.src }); }}>✏️ {hasSource(g.src) ? "แก้ไขที่มา" : "เพิ่มที่มา"}</button>
            </div>
            <div className="mt-1 break-words text-xs text-slate-500">เลขเสา: {g.nos.join(", ")}</div>
            {edit === g.key ? (
              <div className="mt-2 space-y-2">
                <SourceFields value={val} onChange={setVal} />
                <div className="flex gap-2">
                  <button type="button" className="btn !py-1.5" disabled={busy} onClick={() => save(g)}>บันทึก</button>
                  <button type="button" className="btn-ghost !py-1.5" onClick={() => setEdit(null)}>ยกเลิก</button>
                </div>
              </div>
            ) : hasSource(g.src) ? (
              <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2">
                {SRC_FIELDS.filter((f) => g.src[f.k]).map((f) => (
                  <div key={f.k} className={f.k === "note" || f.k === "job" ? "sm:col-span-2" : ""}><dt className="inline text-slate-500">{f.label}: </dt><dd className="inline whitespace-pre-wrap font-medium">{g.src[f.k]}</dd></div>
                ))}
              </dl>
            ) : <p className="mt-2 text-xs text-slate-400">ยังไม่ระบุที่มา</p>}
          </div>
        );
      })}
    </div>
  );
}
