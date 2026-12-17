"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { notify } from "@/lib/status";
import { ANCHOR_CODE } from "@/lib/items";

type Acc = { code: string; name: string };
type Receipt = { id: string; code: string; name: string; kind: string; qty: number; areaName: string; received_at: string; note: string | null };

// ฟอร์มรับเข้า / เพิ่มยอด + ประวัติรับเข้า (ลบต้องใส่รหัส)
export default function AccStockForm({ accessories, areas, receipts, today }: { accessories: Acc[]; areas: { id: string; name: string }[]; receipts: Receipt[]; today: string }) {
  const router = useRouter();
  const [code, setCode] = useState(accessories[0]?.code || "");
  const [kind, setKind] = useState<"N" | "R">("N");
  const [qty, setQty] = useState("");
  const [area, setArea] = useState(areas[0]?.id || "");
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const isAnchor = code === ANCHOR_CODE;

  async function save() {
    const n = Number(qty);
    if (!code) return notify("❌ เลือกรายการอุปกรณ์");
    if (!n || !Number.isFinite(n)) return notify("❌ ใส่จำนวน");
    setBusy(true); notify("กำลังบันทึก...");
    try {
      await api("/api/acc-stock", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, kind, qty: n, area_id: isAnchor ? area : null, received_at: date, note }) });
      notify(`✅ บันทึกรับเข้า ${kind} ${n} แล้ว`);
      setQty(""); setNote(""); router.refresh();
    } catch (e: any) { notify("❌ " + e.message); }
    setBusy(false);
  }
  async function del(r: Receipt) {
    const pass = window.prompt(`ลบรายการรับเข้า ${r.code} ${r.kind} ${r.qty}?\nใส่รหัสเพื่อยืนยัน`);
    if (!pass) return;
    notify("กำลังลบ...");
    try { await api(`/api/acc-stock/${r.id}`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode: pass }) }); notify("✅ ลบแล้ว"); router.refresh(); }
    catch (e: any) { notify("❌ " + e.message); }
  }

  return (
    <div className="space-y-4">
      <div className="card space-y-3">
        <h2 className="text-lg font-bold">➕ รับเข้า / เพิ่มยอด</h2>
        <div>
          <label className="label">รายการอุปกรณ์</label>
          <select className="input" value={code} onChange={(e) => setCode(e.target.value)}>
            {accessories.map((a) => <option key={a.code} value={a.code}>{a.code} · {a.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">สถานะ</label>
          <div className="flex gap-2">
            {(["N", "R"] as const).map((k) => (
              <button key={k} type="button" onClick={() => setKind(k)}
                className={`flex-1 rounded-xl border px-3 py-2 font-semibold ${kind === k ? (k === "N" ? "border-emerald-600 bg-emerald-600 text-white" : "border-orange-500 bg-orange-500 text-white") : "border-slate-300 bg-white text-slate-600"}`}>
                {k === "N" ? "N · ใหม่" : "R · รื้อถอน"}
              </button>
            ))}
          </div>
        </div>
        {isAnchor && (
          <div>
            <label className="label">พื้นที่ (รายการนี้แยกยอดตามพื้นที่)</label>
            <select className="input" value={area} onChange={(e) => setArea(e.target.value)}>
              {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">จำนวน (ใส่ − เพื่อปรับลด)</label><input className="input" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value.replace(/[^\d-]/g, ""))} placeholder="เช่น 100" /></div>
          <div><label className="label">วันที่รับเข้า</label><input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        </div>
        <div><label className="label">หมายเหตุ (ถ้ามี)</label><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="เช่น ใบส่งของเลขที่ / ยอดยกมา" /></div>
        <button type="button" className="btn w-full" disabled={busy} onClick={save}>บันทึกรับเข้า</button>
      </div>

      <div className="card">
        <h2 className="mb-2 text-lg font-bold">ประวัติรับเข้า</h2>
        {receipts.length === 0 ? <p className="text-sm text-slate-400">ยังไม่มีรายการรับเข้า</p> : (
          <ul className="divide-y text-sm">
            {receipts.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-2 py-2">
                <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${r.kind === "N" ? "bg-emerald-100 text-emerald-700" : "bg-orange-100 text-orange-700"}`}>{r.kind}</span>
                <span className="min-w-0 flex-1"><span className="font-mono text-xs text-slate-500">{r.code}</span> {r.name}{r.areaName ? <span className="text-slate-500"> · {r.areaName}</span> : null}{r.note ? <span className="text-slate-400"> · {r.note}</span> : null}</span>
                <b className={r.qty < 0 ? "text-red-600" : ""}>{r.qty > 0 ? "+" : ""}{r.qty}</b>
                <span className="text-xs text-slate-400">{r.received_at}</span>
                <button type="button" className="text-xs text-red-600 underline" onClick={() => del(r)}>ลบ</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
