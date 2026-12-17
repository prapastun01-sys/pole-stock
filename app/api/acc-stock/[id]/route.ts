import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";

// ลบรายการรับเข้า (ลงผิด) — ต้องใส่รหัส (APPROVE_PASSCODE)
export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const b = await req.json().catch(() => ({}));
  const need = (process.env.APPROVE_PASSCODE || "ad112233").trim();
  if (String(b.passcode || "").trim() !== need) return NextResponse.json({ error: "รหัสไม่ถูกต้อง" }, { status: 401 });
  const { error } = await db().from("accessory_receipts").delete().eq("id", params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
