import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;

// แก้ไขที่มา (ชื่องาน/WBS/โครงข่าย/เลขที่เอกสาร/ประวัติ) ของเสาหลายต้น  body: { ids: string[], source: {job,wbs,network,doc,note} }
export async function POST(req: Request) {
  const b = await req.json();
  const ids: string[] = Array.isArray(b.ids) ? b.ids.map(String).filter(Boolean) : [];
  if (ids.length === 0) return NextResponse.json({ error: "ไม่มีเสาที่จะแก้" }, { status: 400 });
  if (ids.length > 3000) return NextResponse.json({ error: "แก้ได้ครั้งละไม่เกิน 3000 ต้น" }, { status: 400 });
  const x = b.source || {};
  const t = (v: any) => { const s = String(v ?? "").trim(); return s ? s : null; };
  const patch = { src_job: t(x.job), src_wbs: t(x.wbs), src_network: t(x.network), src_doc: t(x.doc), src_note: t(x.note) };
  const s = db();
  for (let i = 0; i < ids.length; i += 200) {
    const { error } = await s.from("poles").update(patch).in("id", ids.slice(i, i + 200));
    if (error) return NextResponse.json({ error: error.message.includes("src_") ? "ยังไม่ได้รัน migration_015_pole_source.sql ใน Supabase" : error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
