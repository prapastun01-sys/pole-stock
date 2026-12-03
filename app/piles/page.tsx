import Link from "next/link";
import { db } from "@/lib/supabase";
import { scopedSites } from "@/lib/area";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;

// ระดับ 1: รายการ "จุดกองหมอน" (กองที่เสาหมดแล้วจะไม่แสดง)
export default async function Piles({ searchParams }: { searchParams: { all?: string } }) {
  const showAll = searchParams.all === "1";
  const [{ data: sites, error }, { data: stock }, { data: sizeRows }] = await Promise.all([
    scopedSites("id,name"),
    db().from("v_stock_kind").select("site_id,size_id,kind,total,available"),
    db().from("pole_sizes").select("id,name,sort_order"),
  ]);
  const sizeInfo = new Map<string, { name: string; sort: number }>(((sizeRows || []) as any[]).map((z) => [z.id as string, { name: z.name as string, sort: Number(z.sort_order) || 0 }]));
  if (error) return <div className="card text-red-600">{error.message}</div>;

  const nameOf = new Map<string, string>((sites || []).map((s: any) => [s.id as string, s.name as string]));
  type G = { name: string; piles: Set<string>; active: Set<string>; sizes: Map<string, { sort: number; avail: number; total: number; nw: number; dis: number; other: number }> };
  const groups = new Map<string, G>();
  for (const s of sites || []) if (!groups.has(s.name)) groups.set(s.name, { name: s.name, piles: new Set(), active: new Set(), sizes: new Map() });
  for (const s of sites || []) groups.get(s.name)!.piles.add(s.id);
  for (const r of (stock || []) as any[]) {
    const g = groups.get(nameOf.get(r.site_id) || "");
    if (!g || Number(r.total) === 0) continue;
    const info = sizeInfo.get(r.size_id); if (!info) continue;
    const n = Number(r.available);
    if (n > 0) g.active.add(r.site_id);
    const c = g.sizes.get(info.name) || { sort: info.sort, avail: 0, total: 0, nw: 0, dis: 0, other: 0 };
    c.avail += n; c.total += Number(r.total);
    if (r.kind === "new") c.nw += n; else if (r.kind === "dismantled") c.dis += n; else c.other += n;
    g.sizes.set(info.name, c);
  }

  const all = Array.from(groups.values()).sort((a, b) => a.name.localeCompare(b.name));
  const hasStock = (g: G) => Array.from(g.sizes.values()).some((s) => s.avail > 0);
  const list = showAll ? all : all.filter(hasStock);
  const hidden = all.length - all.filter(hasStock).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">ผังกองเสา</h1>
          <p className="text-sm text-slate-500">เลือกจุดกองหมอน → เลือกขนาดเสา → ดูผังกองเสาของขนาดนั้น</p>
        </div>
        {hidden > 0 && (showAll
          ? <Link href="/piles" className="text-sm text-brand underline">ซ่อนจุดที่เสาหมดแล้ว ({hidden})</Link>
          : <Link href="/piles?all=1" className="text-sm text-slate-500 underline">แสดงจุดที่เสาหมดแล้ว ({hidden})</Link>)}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {list.map((g) => {
          const sz = Array.from(g.sizes.entries()).filter(([, v]) => showAll || v.avail > 0).sort((a, b) => a[1].sort - b[1].sort);
          const avail = sz.reduce((x, [, v]) => x + v.avail, 0);
          const hasOther = sz.some(([, v]) => v.other > 0);
          return (
            <Link key={g.name} href={`/piles/point?name=${encodeURIComponent(g.name)}${showAll ? "&all=1" : ""}`} className="card block hover:border-brand">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold">📍 {g.name}</div>
                  <div className="text-xs text-slate-500">{g.active.size} กอง</div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold text-emerald-600">{avail}</div>
                  <div className="text-xs text-slate-400">ต้นคงเหลือ</div>
                </div>
              </div>
              <ul className="mt-3 space-y-0.5">
                <li className="flex items-baseline gap-3 text-xs text-slate-500">
                  <span className="flex-1" />
                  <span className="w-20 whitespace-nowrap text-right">เสาใหม่</span>
                  <span className="w-20 whitespace-nowrap text-right">เสารื้อถอน</span>
                  {hasOther && <span className="w-14 text-right">อื่นๆ</span>}
                </li>
                {sz.map(([n, v]) => (
                  <li key={n} className="flex items-baseline gap-3">
                    <span className="flex-1 font-medium">{n}</span>
                    <span className="w-20 whitespace-nowrap text-right"><b className={`text-xl ${v.nw ? "text-emerald-600" : "text-slate-300"}`}>{v.nw.toLocaleString()}</b> <span className="text-xs text-slate-500">ต้น</span></span>
                    <span className="w-20 whitespace-nowrap text-right"><b className={`text-xl ${v.dis ? "text-orange-600" : "text-slate-300"}`}>{v.dis.toLocaleString()}</b> <span className="text-xs text-slate-500">ต้น</span></span>
                    {hasOther && <span className="w-14 text-right"><b className="text-lg text-slate-600">{v.other.toLocaleString()}</b></span>}
                  </li>
                ))}
              </ul>
            </Link>
          );
        })}
        {list.length === 0 && <div className="card text-slate-500">{all.length === 0 ? "ยังไม่มีจุดกองหมอน" : "เสาในทุกจุดหมดแล้ว"}</div>}
      </div>
    </div>
  );
}
