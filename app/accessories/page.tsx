import { db } from "@/lib/supabase";
import { computeAccStock, Cell } from "@/lib/accstock";
import { todayBKK, unitOf } from "@/lib/items";
import AccStockForm from "@/components/AccStockForm";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;

const num = (n: number) => n.toLocaleString();
// ช่องยอด: ตัวเลขใหญ่ = คงเหลือ, ตัวเล็ก = รับเข้า / เบิก
function Bal({ c, kind }: { c: Cell; kind: "N" | "R" }) {
  const tone = c.balance < 0 ? "text-red-600" : c.balance === 0 ? "text-slate-300" : kind === "N" ? "text-emerald-600" : "text-orange-600";
  return (
    <div className="text-right">
      <b className={`text-xl ${tone}`}>{num(c.balance)}</b>
      <div className="whitespace-nowrap text-[11px] text-slate-400">รับ {num(c.received)} · เบิก {num(c.withdrawn)}</div>
    </div>
  );
}

// ยอดอุปกรณ์เสริมคงเหลือ แยกสถานะ N (ใหม่) / R (รื้อถอน) + บันทึกรับเข้า
export default async function Accessories() {
  let st;
  try { st = await computeAccStock(); } catch (e: any) { return <div className="card text-red-600">{e?.message}</div>; }

  const names = new Map(st.rows.map((r) => [r.code, r.name]));
  const areaName = new Map(st.areas.map((a) => [a.id, a.name]));
  let receipts: any[] = [];
  if (st.migrated) {
    const { data } = await db().from("accessory_receipts").select("id,code,kind,qty,area_id,received_at,note,created_at").order("created_at", { ascending: false }).limit(100);
    receipts = (data || []).map((r: any) => ({ ...r, name: names.get(r.code) || "", areaName: r.area_id ? areaName.get(r.area_id) || "" : "" }));
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">🧰 อุปกรณ์เสริมคงเหลือ</h1>
        <p className="text-sm text-slate-500">ยอดคงเหลือ = รับเข้า − เบิก แยกสถานะ N (ใหม่) / R (รื้อถอน) · แอนเคอร์เพลท 1-00-004-0001 แยกยอดตามพื้นที่ รายการอื่นรวมทุกพื้นที่</p>
      </div>

      {!st.migrated && <div className="card border-amber-300 bg-amber-50 text-sm text-amber-800">⚠️ ยังไม่ได้รัน <b>supabase/migration_014_acc_stock.sql</b> ใน Supabase SQL Editor — ยังบันทึกรับเข้าไม่ได้</div>}

      <div className="card !p-0 overflow-hidden">
        <div className="flex items-center gap-3 border-b bg-slate-50 px-4 py-2 text-xs font-medium text-slate-500">
          <span className="flex-1">รายการ</span>
          <span className="w-28 text-right text-emerald-700">N · ใหม่</span>
          <span className="w-28 text-right text-orange-600">R · รื้อถอน</span>
        </div>
        {st.rows.map((r) => (
          <div key={r.code} className="border-b last:border-0">
            <div className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="font-mono text-xs text-slate-500">{r.code}</div>
                <div className="text-sm font-medium">{r.name} <span className="text-xs font-normal text-slate-400">({unitOf(r.name)})</span></div>
                {r.byArea && <div className="text-xs text-slate-400">ยอดรวมทุกพื้นที่ · แยกพื้นที่ด้านล่าง</div>}
              </div>
              <div className="w-28"><Bal c={r.N} kind="N" /></div>
              <div className="w-28"><Bal c={r.R} kind="R" /></div>
            </div>
            {r.byArea && r.byArea.map((a) => (
              <div key={a.areaId} className="flex items-center gap-3 bg-slate-50/70 px-4 py-2 pl-8">
                <div className="flex-1 text-sm">📍 {a.areaName}</div>
                <div className="w-28"><Bal c={a.N} kind="N" /></div>
                <div className="w-28"><Bal c={a.R} kind="R" /></div>
              </div>
            ))}
          </div>
        ))}
      </div>

      <AccStockForm accessories={st.rows.map((r) => ({ code: r.code, name: r.name }))} areas={st.areas} receipts={receipts} today={todayBKK()} />
    </div>
  );
}
