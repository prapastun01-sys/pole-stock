"use client";
import { useEffect, useState } from "react";
import { findDupPiles, nextPile, splitPiles, normName, normZone } from "@/lib/siteKey";
import { api } from "@/lib/client";
import { useStatus } from "@/lib/status";

export default function Sites() {
  const [sites, setSites] = useState<any[]>([]);
  const [sizes, setSizes] = useState<any[]>([]);
  const [areas, setAreas] = useState<any[]>([]);
  const [curArea, setCurArea] = useState("");
  const [f, setF] = useState({ name: "", zone: "", pile: "", lat: "", lng: "", note: "", area_id: "" });
  const [size, setSize] = useState("");
  const [msg, setMsg] = useStatus();
  const [busy, setBusy] = useState(false);
  const [pileTouched, setPileTouched] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [d, setD] = useState<any>({ name: "", zone: "", pile: "", lat: "", lng: "", note: "", area_id: "" });

  const load = () => api("/api/master").then((j) => { setSites(j.sites); setSizes(j.sizes); setAreas(j.areas || []); setCurArea(j.area?.id || ""); }).catch((e) => setMsg(e.message));
  useEffect(() => { load(); }, []);

  // กองที่มีอยู่แล้วใน (ชื่อจุด + Zone) เดียวกัน → เสนอเลขกองถัดไปให้อัตโนมัติ + เตือนถ้าซ้ำ
  const sameZone = sites.filter((x) => normName(x.name) === normName(f.name) && normZone(x.zone) === normZone(f.zone));
  const suggest = f.name.trim() ? nextPile(sites, f.name, f.zone) : "";
  const dupNew = f.name.trim() ? findDupPiles(sites, f.name, f.zone, splitPiles(f.pile).length ? splitPiles(f.pile) : [""]) : [];
  useEffect(() => { if (!pileTouched) setF((x) => (x.pile === suggest ? x : { ...x, pile: suggest })); /* eslint-disable-next-line */ }, [suggest, pileTouched]);
  const dupEdit = editId ? findDupPiles(sites, d.name, d.zone, [String(d.pile || "").trim()], editId) : [];
  const names = Array.from(new Set(sites.map((x) => x.name as string))).sort((a, b) => a.localeCompare(b));
  const pileName = (x: any) => [x.zone && `Zone ${x.zone}`, x.pile].filter(Boolean).join(" / ") || "กองหลัก";

  function locate() {
    if (!navigator.geolocation) return setMsg("❌ อุปกรณ์ไม่รองรับ GPS");
    navigator.geolocation.getCurrentPosition(
      (p) => setF((x) => ({ ...x, lat: p.coords.latitude.toFixed(6), lng: p.coords.longitude.toFixed(6) })),
      () => setMsg("❌ ดึงตำแหน่งไม่ได้ กรุณาอนุญาตการเข้าถึงตำแหน่ง"),
      { enableHighAccuracy: true, timeout: 15000 }
    );
  }

  // รองรับวางพิกัดแบบ "13.7563, 100.5018" จาก Google Maps
  function pasteCoord(v: string) {
    const m = v.match(/(-?\d+\.\d+)\s*[, ]\s*(-?\d+\.\d+)/);
    if (m) setF((x) => ({ ...x, lat: m[1], lng: m[2] }));
  }

  async function addSite(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg("กำลังบันทึก...");
    try {
      const j = await api("/api/sites", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, area_id: f.area_id || curArea }) });
      setF({ name: "", zone: "", pile: "", lat: "", lng: "", note: "", area_id: "" }); setPileTouched(false);
      setMsg(j.count > 1 ? `✅ สร้าง ${j.count} กองแล้ว` : "✅ เพิ่มจุดกองหมอนแล้ว");
      load();
    } catch (e: any) { setMsg("❌ " + e.message); }
    setBusy(false);
  }

  function startEdit(s: any) {
    setEditId(s.id);
    setD({ name: s.name || "", zone: s.zone || "", pile: s.pile || "", lat: s.lat ?? "", lng: s.lng ?? "", note: s.note || "", area_id: s.area_id || "" });
    setMsg("");
  }
  async function saveEdit() {
    setBusy(true); setMsg("");
    try {
      await api(`/api/sites/${editId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) });
      setEditId(null); setMsg("✅ แก้ไขแล้ว"); load();
    } catch (e: any) { setMsg("❌ " + e.message); }
    setBusy(false);
  }

  async function addSize(e: React.FormEvent) {
    e.preventDefault();
    if (!size.trim()) return;
    setMsg("กำลังเพิ่มขนาดเสา...");
    try {
      await api("/api/sizes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: size }) });
      setSize(""); load(); setMsg("✅ เพิ่มขนาดเสาแล้ว");
    } catch (e: any) { setMsg("❌ " + e.message); }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">จุดกองหมอน</h1>

      <form onSubmit={addSite} className="card space-y-3">
        <h2 className="font-semibold">เพิ่มจุดกองหมอน</h2>
        <div><label className="label">ชื่อจุด *</label><input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="เช่น ที่เช่า / อ.เมือง" list="site-names" /><datalist id="site-names">{names.map((n) => <option key={n} value={n} />)}</datalist></div>
        <div><label className="label">พื้นที่</label><select className="input" value={f.area_id || curArea} onChange={(e) => setF({ ...f, area_id: e.target.value })}><option value="">ยังไม่ระบุ</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
        <div><label className="label">Zone</label><input className="input" value={f.zone} list="zone-names" onChange={(e) => { setF({ ...f, zone: e.target.value }); setPileTouched(false); }} placeholder="เช่น โซน A, Zone 1 (เว้นว่างได้)" /><datalist id="zone-names">{Array.from(new Set(sites.filter((x) => normName(x.name) === normName(f.name) && x.zone).map((x) => x.zone as string))).map((z) => <option key={z} value={z} />)}</datalist></div>
        <div><label className="label">กอง (ถ้าจุดเดียวมีหลายกอง — คั่นด้วย , เพื่อสร้างหลายกองพร้อมกัน)</label><input className={`input ${dupNew.length ? "!border-red-500 !bg-red-50" : ""}`} value={f.pile} onChange={(e) => { setPileTouched(true); setF({ ...f, pile: e.target.value }); }} placeholder="เช่น 1, 2, 3 = สร้าง 3 กอง (เว้นว่างได้)" />
          {sameZone.length > 0 && <p className="mt-1 text-xs text-slate-500">มีกองแล้วในจุด/Zone นี้ ({sameZone.length}): {sameZone.map((x) => x.pile || "กองหลัก").join(", ")}{suggest && !pileTouched ? ` → ใส่เลขกองถัดไปให้อัตโนมัติ (${suggest})` : ""}</p>}
          {dupNew.length > 0 && <p className="mt-1 text-sm font-medium text-red-600">❌ ซ้ำกับกองที่มีอยู่แล้ว: {dupNew.join(", ")} — บันทึกไม่ได้</p>}
        </div>
        <div>
          <label className="label">พิกัด (วางจาก Google Maps ได้ เช่น 13.7563, 100.5018)</label>
          <input className="input" placeholder="วางพิกัดที่นี่" onChange={(e) => pasteCoord(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Latitude</label><input className="input" inputMode="decimal" value={f.lat} onChange={(e) => setF({ ...f, lat: e.target.value })} /></div>
          <div><label className="label">Longitude</label><input className="input" inputMode="decimal" value={f.lng} onChange={(e) => setF({ ...f, lng: e.target.value })} /></div>
        </div>
        <button type="button" className="btn-ghost" onClick={locate}>📍 ใช้ตำแหน่งปัจจุบัน (GPS)</button>
        <div><label className="label">หมายเหตุ</label><input className="input" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></div>
        <button className="btn w-full" disabled={busy || dupNew.length > 0}>บันทึกจุดกอง</button>
      </form>

      <section className="card">
        <h2 className="mb-2 font-semibold">จุดกองใหญ่ ({names.length}) · {sites.length} กอง</h2>
        <div className="space-y-2">
          {names.map((n) => (
            <details key={n} className="rounded-xl border border-slate-200" open={sites.some((s) => s.name === n && s.id === editId)}>
              <summary className="cursor-pointer select-none px-3 py-2.5 font-medium">📍 {n} <span className="text-sm font-normal text-slate-500">({sites.filter((s) => s.name === n).length} กอง)</span></summary>
              <ul className="divide-y border-t px-3">
          {sites.filter((s) => s.name === n).map((s) => (
              <li key={s.id} className="py-2">
                {editId === s.id ? (
                  <div className="space-y-2 rounded-xl bg-slate-50 p-3">
                    <div><label className="label">ชื่อจุด *</label><input className="input" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></div>
                    <div><label className="label">พื้นที่</label><select className="input" value={d.area_id} onChange={(e) => setD({ ...d, area_id: e.target.value })}><option value="">ยังไม่ระบุ</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
                    <div><label className="label">Zone</label><input className="input" value={d.zone} onChange={(e) => setD({ ...d, zone: e.target.value })} placeholder="เว้นว่างได้" /></div>
                    <div><label className="label">กอง</label><input className="input" value={d.pile} onChange={(e) => setD({ ...d, pile: e.target.value })} placeholder="เว้นว่างได้" /></div>
                    <div className="grid grid-cols-2 gap-2">
                      <div><label className="label">Latitude</label><input className="input" inputMode="decimal" value={d.lat} onChange={(e) => setD({ ...d, lat: e.target.value })} /></div>
                      <div><label className="label">Longitude</label><input className="input" inputMode="decimal" value={d.lng} onChange={(e) => setD({ ...d, lng: e.target.value })} /></div>
                    </div>
                    <div><label className="label">หมายเหตุ</label><input className="input" value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} /></div>
                    {dupEdit.length > 0 && <p className="text-sm font-medium text-red-600">❌ ซ้ำกับกองที่มีอยู่แล้ว: {dupEdit.join(", ")}</p>}
                    <div className="flex gap-2">
                      <button type="button" className="btn" disabled={busy || dupEdit.length > 0} onClick={saveEdit}>บันทึก</button>
                      <button type="button" className="btn-ghost" onClick={() => setEditId(null)}>ยกเลิก</button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-medium">{pileName(s)}</div>
                      <div className="text-xs text-slate-500">{s.lat != null ? `${s.lat}, ${s.lng}` : "ไม่มีพิกัด"}{s.note ? ` · ${s.note}` : ""}</div>
                    </div>
                    <div className="flex shrink-0 gap-1.5">
                      {s.lat != null && <a className="btn-ghost !py-1.5 text-sm" target="_blank" href={`https://maps.google.com/?q=${s.lat},${s.lng}`}>🗺</a>}
                      <button type="button" className="btn-ghost !py-1.5 text-sm" onClick={() => startEdit(s)}>✏️ แก้ไข</button>
                    </div>
                  </div>
                )}
              </li>
            ))}
                </ul>
            </details>
          ))}
          {sites.length === 0 && <p className="py-3 text-slate-500">ยังไม่มีข้อมูล</p>}
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">ขนาดเสา</h2>
        <div className="flex flex-wrap gap-2">{sizes.map((z) => <span key={z.id} className="chip">{z.name}</span>)}</div>
        <form onSubmit={addSize} className="flex gap-2">
          <input className="input" placeholder="เพิ่มขนาดใหม่ เช่น 10 เมตร" value={size} onChange={(e) => setSize(e.target.value)} />
          <button className="btn shrink-0">เพิ่ม</button>
        </form>
      </section>
    </div>
  );
}
