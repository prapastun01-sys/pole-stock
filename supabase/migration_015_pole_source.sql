-- ที่มาของเสารื้อถอน / หมดอายุ / หัก : ชื่องาน, WBS, โครงข่าย, เลขที่เอกสาร, ประวัติ
alter table public.poles add column if not exists src_job     text;
alter table public.poles add column if not exists src_wbs     text;
alter table public.poles add column if not exists src_network text;
alter table public.poles add column if not exists src_doc     text;
alter table public.poles add column if not exists src_note    text;
