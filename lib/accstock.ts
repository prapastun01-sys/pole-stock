import { db } from "@/lib/supabase";
import { ANCHOR_CODE, ANCHOR_AREA_NAMES } from "@/lib/items";

export type Cell = { received: number; withdrawn: number; balance: number };
export type AccRow = {
  code: string; name: string;
  N: Cell; R: Cell; // รวมทุกพื้นที่ (ยอดรวมของรายการนี้)
  byArea?: { areaId: string; areaName: string; N: Cell; R: Cell }[]; // เฉพาะ ANCHOR_CODE
};
export type AccStock = { rows: AccRow[]; areas: { id: string; name: string }[]; migrated: boolean };

const cell = (r = 0, w = 0): Cell => ({ received: r, withdrawn: w, balance: r - w });

async function fetchAll(table: string, cols: string, extra?: (q: any) => any): Promise<{ data: any[]; error: any }> {
  const out: any[] = [];
  for (let from = 0; ; from += 1000) {
    let q = db().from(table).select(cols).range(from, from + 999);
    if (extra) q = extra(q);
    const { data, error } = await q;
    if (error) return { data: [], error };
    out.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return { data: out, error: null };
}

// ยอดอุปกรณ์เสริมคงเหลือ = รับเข้า (accessory_receipts) − เบิก (items ในใบเบิกทุกใบ รวมที่ยังรออนุมัติ)
export async function computeAccStock(): Promise<AccStock> {
  const s = db();
  const [accQ, areaQ] = await Promise.all([
    s.from("accessories").select("code,name,sort_order").eq("active", true).order("sort_order").order("code"),
    s.from("areas").select("id,name,sort_order").order("sort_order").order("name"),
  ]);
  const accs = ((accQ.data || []) as any[]).sort((a: any, b: any) => String(a.code).localeCompare(String(b.code), "en", { numeric: true }));
  const allAreas = (areaQ.data || []) as any[];
  const areas: { id: string; name: string }[] = ANCHOR_AREA_NAMES.map((n: string) => allAreas.find((a) => a.name === n)).filter(Boolean).map((a: any) => ({ id: a.id as string, name: a.name as string }));

  const rec = await fetchAll("accessory_receipts", "code,kind,qty,area_id");
  const migrated = !rec.error;

  // ใบเบิกที่มีอุปกรณ์ (area_id ไม่มีในฐานข้อมูลเก่า → ถอยไปใช้ select แบบไม่มี area_id)
  let wq = await fetchAll("withdrawals", "id,items,area_id");
  if (wq.error) wq = await fetchAll("withdrawals", "id,items");
  const wds = wq.data.filter((w) => Array.isArray(w.items) && w.items.length > 0);

  // พื้นที่ของใบเบิกที่มี ANCHOR แต่ไม่ได้เก็บ area_id → หาจากกองของเสาในใบนั้น
  const areaOfW = new Map<string, string | null>();
  const need = wds.filter((w) => !w.area_id && w.items.some((i: any) => i.code === ANCHOR_CODE)).map((w) => w.id as string);
  if (need.length) {
    const siteArea = new Map<string, string | null>();
    const sq = await fetchAll("sites", "id,area_id");
    for (const x of sq.data) siteArea.set(x.id, x.area_id);
    for (let i = 0; i < need.length; i += 60) {
      const { data } = await s.from("poles").select("withdrawal_id,site_id").in("withdrawal_id", need.slice(i, i + 60)).limit(5000);
      for (const p of (data || []) as any[]) if (!areaOfW.has(p.withdrawal_id)) areaOfW.set(p.withdrawal_id, siteArea.get(p.site_id) ?? null);
    }
  }

  type Agg = { r: number; w: number };
  const agg = new Map<string, Agg>();
  const key = (code: string, kind: string, area: string) => `${code}|${kind}|${area}`;
  const bump = (k: string, f: "r" | "w", n: number) => { const a = agg.get(k) || { r: 0, w: 0 }; a[f] += n; agg.set(k, a); };
  for (const r of rec.data) bump(key(r.code, r.kind, r.code === ANCHOR_CODE ? r.area_id || "-" : "all"), "r", Number(r.qty) || 0);
  for (const w of wds) {
    for (const i of w.items) {
      const kind = i.kind === "R" ? "R" : "N";
      const area = i.code === ANCHOR_CODE ? (w.area_id || areaOfW.get(w.id) || "-") : "all";
      bump(key(i.code, kind, area), "w", Number(i.qty) || 0);
    }
  }
  const get = (code: string, kind: string, area: string) => { const a = agg.get(key(code, kind, area)); return cell(a?.r || 0, a?.w || 0); };
  const sumAll = (code: string, kind: string) => {
    let r = 0, w = 0;
    agg.forEach((v, k) => { if (k.startsWith(`${code}|${kind}|`)) { r += v.r; w += v.w; } });
    return cell(r, w);
  };

  // รายการที่เคยเบิก/รับแต่ไม่อยู่ในรายการหลัก (ถูกปิดใช้) ก็ยังแสดง
  const known = new Set(accs.map((a) => a.code));
  const extra: any[] = [];
  const seen = new Set<string>();
  agg.forEach((_, k) => { const c = k.split("|")[0]; if (!known.has(c) && !seen.has(c)) { seen.add(c); extra.push({ code: c, name: c }); } });

  const rows: AccRow[] = [...accs, ...extra].map((a) => {
    const row: AccRow = { code: a.code, name: a.name, N: sumAll(a.code, "N"), R: sumAll(a.code, "R") };
    if (a.code === ANCHOR_CODE) {
      const byArea: NonNullable<AccRow["byArea"]> = areas.map((ar: { id: string; name: string }) => ({ areaId: ar.id, areaName: ar.name, N: get(a.code, "N", ar.id), R: get(a.code, "R", ar.id) }));
      row.byArea = byArea;
      // ยอดที่ไม่อยู่ใน 4 พื้นที่ที่แยก (เช่น เบิกจากพื้นที่อื่น/ไม่ระบุ) แสดงแยกถ้ามี
      const other = (k: "N" | "R") => { const t = sumAll(a.code, k); let r = t.received, w = t.withdrawn; areas.forEach((ar: { id: string; name: string }) => { const c = get(a.code, k, ar.id); r -= c.received; w -= c.withdrawn; }); return cell(r, w); };
      const oN = other("N"), oR = other("R");
      if (oN.received || oN.withdrawn || oR.received || oR.withdrawn) byArea.push({ areaId: "-", areaName: "พื้นที่อื่น/ไม่ระบุ", N: oN, R: oR });
    }
    return row;
  });
  return { rows, areas, migrated };
}
