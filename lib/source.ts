import { db } from "./supabase";

// ที่มาของเสา (เสารื้อถอน/หมดอายุ/หัก)
export type Source = { job: string; wbs: string; network: string; doc: string; note: string };
export const EMPTY_SOURCE: Source = { job: "", wbs: "", network: "", doc: "", note: "" };
export const SRC_FIELDS: { k: keyof Source; label: string; ph: string }[] = [
  { k: "job", label: "ชื่องาน", ph: "เช่น งานรื้อย้ายระบบจำหน่าย ..." },
  { k: "wbs", label: "WBS", ph: "เช่น P-6x-xxxxx" },
  { k: "network", label: "โครงข่าย", ph: "เลขโครงข่าย (Network)" },
  { k: "doc", label: "เลขที่เอกสาร", ph: "เลขที่เอกสาร/ใบส่งคืน" },
  { k: "note", label: "ประวัติ/หมายเหตุ", ph: "ประวัติเพิ่มเติม" },
];
export const hasSource = (s?: Partial<Source> | null) => !!s && SRC_FIELDS.some((f) => String(s[f.k] ?? "").trim());

export type SourceGroup = { key: string; siteId: string; kind: string; sizeName: string; ids: string[]; nos: string[]; src: Source };

// ดึงเสาที่ไม่ใช่เสาใหม่ แล้วจัดกลุ่มตาม (กอง, ประเภท, ขนาด, ที่มา) — ถ้ายังไม่ได้รัน migration_015 คืน migrated=false
export async function fetchSourceGroups(siteIds: string[], opts: { sizeId?: string; kind?: string } = {}): Promise<{ groups: SourceGroup[]; migrated: boolean }> {
  if (siteIds.length === 0) return { groups: [], migrated: true };
  const s = db();
  const rows: any[] = [];
  for (let from = 0; ; from += 1000) {
    let q = s.from("poles").select("id,site_id,pole_no,tier,pos,kind,size_id,src_job,src_wbs,src_network,src_doc,src_note,pole_sizes(name)")
      .in("site_id", siteIds).neq("kind", "new")
      .order("tier", { ascending: true, nullsFirst: false }).order("pos", { ascending: true, nullsFirst: false }).order("pole_no")
      .range(from, from + 999);
    if (opts.sizeId) q = q.eq("size_id", opts.sizeId);
    if (opts.kind) q = q.eq("kind", opts.kind);
    const { data, error } = await q;
    if (error) return { groups: [], migrated: false };
    rows.push(...(data || []));
    if ((data || []).length < 1000) break;
  }
  const map = new Map<string, SourceGroup>();
  for (const r of rows as any[]) {
    const src: Source = { job: r.src_job || "", wbs: r.src_wbs || "", network: r.src_network || "", doc: r.src_doc || "", note: r.src_note || "" };
    const key = [r.site_id, r.kind, r.size_id, src.job, src.wbs, src.network, src.doc, src.note].join("|");
    let g = map.get(key);
    if (!g) { g = { key, siteId: r.site_id, kind: r.kind, sizeName: r.pole_sizes?.name || "", ids: [], nos: [], src }; map.set(key, g); }
    g.ids.push(r.id); g.nos.push(r.pole_no);
  }
  return { groups: Array.from(map.values()), migrated: true };
}
