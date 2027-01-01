"use client";

import type { Contact } from "@/types/portfolio";

interface Props {
  contact: Contact;
  onChange: (contact: Contact) => void;
}

const inp = "border border-line bg-bg px-2 py-1.5 text-sm text-ink rounded-theme w-full";

export default function ContactSection({ contact, onChange }: Props) {
  const f = (key: keyof Contact, val: string) =>
    onChange({ ...contact, [key]: val || (key === "manager" ? undefined : "") });

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-xs uppercase tracking-wide text-muted">Contact</h3>
      {(["email", "phone", "line", "instagram"] as const).map((key) => (
        <label key={key} className="flex flex-col gap-1">
          <span className="text-xs text-muted capitalize">{key}</span>
          <input type="text" value={contact[key]} onChange={(e) => f(key, e.target.value)} className={inp} />
        </label>
      ))}
      <label className="flex flex-col gap-1">
        <span className="text-xs text-muted">Manager (optional)</span>
        <input type="text" value={contact.manager ?? ""} onChange={(e) => f("manager", e.target.value)} className={inp} placeholder="Name — email" />
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={contact.hidePhone ?? false}
          onChange={(e) => onChange({ ...contact, hidePhone: e.target.checked || undefined })}
        />
        <span className="text-xs text-muted">Hide phone from public contact list</span>
      </label>
    </div>
  );
}
