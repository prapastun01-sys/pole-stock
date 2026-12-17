-- =====================================================================
-- Migration 014: ยอดอุปกรณ์เสริมคงเหลือ (รับเข้า / เบิก) แยกสถานะ N (ใหม่) / R (รื้อถอน)
-- รันใน Supabase → SQL Editor → Run (รันซ้ำได้)
--  * รับเข้า = บันทึกยอดเข้าคลัง (ตั้งยอดเริ่มต้น/เพิ่มยอด) — ยอดคงเหลือ = รับเข้า − ที่เบิกในใบเบิก
--  * 1-00-004-0001 (ANCHOR PLATE 550X550X150) แยกยอดตามพื้นที่ (area_id), รายการอื่นรวมทุกพื้นที่ (area_id = null)
-- =====================================================================
create table if not exists public.accessory_receipts (
  id          uuid primary key default gen_random_uuid(),
  code        text not null,
  kind        text not null default 'N' check (kind in ('N','R')),
  qty         int  not null check (qty <> 0),
  area_id     uuid references public.areas(id) on delete set null,
  received_at date not null default current_date,
  note        text,
  created_at  timestamptz not null default now()
);
create index if not exists accessory_receipts_code_idx on public.accessory_receipts (code);
alter table public.accessory_receipts enable row level security;
