"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { notify } from "@/lib/status";
import ApprovalCard from "@/components/ApprovalCard";

// รายการรออนุมัติ: เลือกหลายใบ / เลือกทั้งหมด แล้วอนุมัติครั้งเดียวด้วยรหัสเดียว
export default function ApprovalList({ cards }: { cards: any[] }) {
  const router = useRouter();
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  const all = cards.length > 0 && cards.every((c) => sel.has(c.id));
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toggleAll = () => setSel(all ? new Set() : new Set(cards.map((c) => c.id)));
  const chosen = cards.filter((c) => sel.has(c.id));

  async function approveAll(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return notify("❌ กรุณาใส่รหัสอนุมัติ");
    setBusy(true);
    let ok = 0, tg = 0; const fail: string[] = [];
    for (let i = 0; i < chosen.length; i++) {
      const c = chosen[i];
      notify(`กำลังอนุมัติ ${i + 1}/${chosen.length} : ${c.job_name}`);
      try {
        const r = await api(`/api/withdrawals/${c.id}/approve`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ passcode: code }) });
        ok++; if (r.notified) tg++;
      } catch (err: any) {
        fail.push(`${c.job_name}: ${err.message}`);
        if (/รหัส/.test(err.message || "")) break; // รหัสผิด ไม่ต้องลองใบอื่นต่อ
      }
    }
    setBusy(false); setOpen(false); setCode(""); setSel(new Set());
    router.refresh();
    notify(fail.length
      ? `⚠️ อนุมัติสำเร็จ ${ok} ใบ · ไม่สำเร็จ ${fail.length} ใบ\n${fail.join("\n")}`
      : `✅ อนุมัติ ${ok} ใบเรียบร้อย${tg < ok ? ` (แจ้ง Telegram ได้ ${tg} ใบ)` : " และแจ้งเตือน Telegram แล้ว"}`);
  }

  return (
    <div className="space-y-4">
      {cards.length > 0 && (
        <div className="sticky top-0 z-30 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-sm backdrop-blur">
          <label className="flex items-center gap-2 font-medium">
            <input type="checkbox" className="h-5 w-5 accent-teal-700" checked={all} onChange={toggleAll} /> เลือกทั้งหมด ({cards.length} ใบ)
          </label>
          <span className="text-sm text-slate-500">เลือกแล้ว {sel.size} ใบ</span>
          <button type="button" className="btn ml-auto" disabled={sel.size === 0} onClick={() => setOpen(true)}>✅ อนุมัติที่เลือก ({sel.size})</button>
        </div>
      )}
      {cards.map((c) => <ApprovalCard key={c.id} p={c} selected={sel.has(c.id)} onToggle={() => toggle(c.id)} />)}
      {cards.length === 0 && <div className="card text-slate-500">ไม่มีใบเบิกที่รออนุมัติ</div>}

      {open && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-5 backdrop-blur-[2px]" role="dialog" aria-label="อนุมัติหลายใบ" onClick={() => !busy && setOpen(false)}>
          <form onSubmit={approveAll} className="w-full max-w-sm space-y-3 rounded-3xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-light text-2xl">🔐</div>
            <h2 className="text-center text-lg font-bold">อนุมัติ {chosen.length} ใบเบิก</h2>
            <ul className="max-h-32 overflow-y-auto rounded-lg bg-slate-50 p-2 text-xs text-slate-600">{chosen.map((c) => <li key={c.id} className="truncate">• {c.job_name}</li>)}</ul>
            <div className="flex gap-2">
              <input className="input text-center" autoFocus type={show ? "text" : "password"} placeholder="รหัสอนุมัติ" value={code} onChange={(e) => setCode(e.target.value)}
                autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} />
              <button type="button" className="btn-ghost shrink-0" onClick={() => setShow(!show)}>{show ? "ซ่อน" : "แสดง"}</button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="btn-ghost" disabled={busy} onClick={() => setOpen(false)}>ยกเลิก</button>
              <button className="btn" disabled={busy}>อนุมัติทั้งหมด</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
