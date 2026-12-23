// เทียบชื่อจุด/Zone/กอง แบบไม่สนตัวพิมพ์เล็กใหญ่ ช่องว่าง และคำว่า "Zone"/"โซน" (กันสร้างกองซ้ำ/ซ้อนทับ)
export const normName = (v: any) => String(v ?? "").trim().replace(/\s+/g, " ").toLowerCase();
export const normZone = (v: any) => normName(v).replace(/^(zone|โซน)\s*/i, "");
export const normPile = (v: any) => normName(v).replace(/^(กอง)\s*/, "");
export const splitPiles = (v: any): string[] => Array.from(new Set(String(v ?? "").split(/[,，、\n]/).map((x) => x.trim()).filter(Boolean)));

// กองใน (ชื่อจุด + Zone) เดียวกัน ที่ซ้ำกับ pile ที่จะสร้าง/แก้
export function findDupPiles(sites: { id?: string; name: any; zone: any; pile: any }[], name: any, zone: any, piles: string[], exceptId?: string): string[] {
  const set = new Set(piles.map(normPile));
  return sites
    .filter((x) => x.id !== exceptId && normName(x.name) === normName(name) && normZone(x.zone) === normZone(zone) && set.has(normPile(x.pile)))
    .map((x) => String(x.pile || "") || "กองหลัก");
}

// เลขกองถัดไป (จากกองที่เป็นตัวเลขล้วนใน Zone เดียวกัน) — ไม่มีเลยคืน "1", ถ้ารูปแบบไม่ใช่ตัวเลขล้วนคืน ""
export function nextPile(sites: { name: any; zone: any; pile: any }[], name: any, zone: any): string {
  const same = sites.filter((x) => normName(x.name) === normName(name) && normZone(x.zone) === normZone(zone));
  const piles = same.map((x) => String(x.pile ?? "").trim()).filter(Boolean);
  if (piles.length === 0) return same.length ? "" : "1";
  const nums = piles.filter((p) => /^\d+$/.test(p)).map(Number);
  return nums.length === piles.length ? String(Math.max(...nums) + 1) : "";
}
