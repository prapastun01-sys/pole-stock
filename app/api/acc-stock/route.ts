import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { computeAccStock } from "@/lib/accstock";
import { ANCHOR_CODE, ANCHOR_AREA_NAMES, isYmd, todayBKK } from "@/lib/items";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;

// ยอดอุปกรณ์เสริมคงเหลือ (ใช้ในหน้าเบิกเสาเพื่อแสดงยอดคงเหลือ)
export async function GET() {
  try { return NextResponse.json(await computeAccStock()); }
  catch (e: any) { return NextResponse.json({ error: e?.message || "คำนวณยอดไม่สำเร็จ" }, { status: 500 }); }
}

// บันทึกรับเข้า / เพิ่มยอด  body: { code, kind: "N"|"R", qty, area_id?, received_at?, note? }
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const code = String(b.code || "").trim();
  const kind = b.kind === "R" ? "R" : "N";
  const qty = Math.floor(Number(b.qty));
  if (!code) return NextResponse.json({ error: "เลือกรายการอุปกรณ์" }, { status: 400 });
  if (!Number.isFinite(qty) || qty === 0) return NextResponse.json({ error: "ใส่จำนวนให้ถูกต้อง" }, { status: 400 });
  const s = db();
  let area_id: string | null = null;
  if (code === ANCHOR_CODE) {
    const { data: ar } = await s.from("areas").select("id,name").eq("id", String(b.area_id || ""));
    if (!ar?.[0] || !ANCHOR_AREA_NAMES.includes(ar[0].name)) return NextResponse.json({ error: "รายการนี้ต้องเลือกพื้นที่ (นครพนม / ธาตุพนม / นาแก / บ้านแพง)" }, { status: 400 });
    area_id = ar[0].id;
  }
  const { error } = await s.from("accessory_receipts").insert({
    code, kind, qty, area_id, received_at: isYmd(b.received_at) ? b.received_at : todayBKK(), note: String(b.note || "").trim() || null,
  });
  if (error) return NextResponse.json({ error: error.message + (/accessory_receipts/.test(error.message) ? " (ต้องรัน migration_014_acc_stock.sql)" : "") }, { status: 500 });
  return NextResponse.json({ ok: true });
}
