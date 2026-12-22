"use client";
import { SRC_FIELDS, type Source } from "@/lib/source";

// ช่องกรอกที่มา (ชื่องาน / WBS / โครงข่าย / เลขที่เอกสาร / ประวัติ)
export default function SourceFields({ value, onChange }: { value: Source; onChange: (v: Source) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {SRC_FIELDS.map((f) => (
        <div key={f.k} className={f.k === "note" || f.k === "job" ? "sm:col-span-2" : ""}>
          <label className="label">{f.label}</label>
          {f.k === "note"
            ? <textarea className="input min-h-16" placeholder={f.ph} value={value[f.k]} onChange={(e) => onChange({ ...value, [f.k]: e.target.value })} />
            : <input className="input" placeholder={f.ph} value={value[f.k]} onChange={(e) => onChange({ ...value, [f.k]: e.target.value })} />}
        </div>
      ))}
    </div>
  );
}
