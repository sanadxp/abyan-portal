import { useState } from 'react';
import { Phone, Mail, Globe, MapPin } from 'lucide-react';
import { Card, Badge } from './ui';
import type { Organization } from '../data/organizations';

function initials(name: string): string {
  const m = name.match(/\(([^)]+)\)/);
  if (m) return m[1].trim();
  return name.trim().slice(0, 2);
}

function OrgLogo({ org }: { org: Organization }) {
  const [err, setErr] = useState(false);
  if (org.logo && !err) {
    return (
      <img
        src={org.logo}
        alt={org.name}
        onError={() => setErr(true)}
        className="w-14 h-14 rounded-xl object-contain bg-[#252525] border border-[#333333] p-1.5 shrink-0"
      />
    );
  }
  return (
    <div className="w-14 h-14 rounded-xl bg-[rgba(8,66,160,0.15)] text-[#87a9ff] flex items-center justify-center font-bold text-sm shrink-0">
      {initials(org.name)}
    </div>
  );
}

function Field({ icon: Icon, label, children }: { icon: typeof Phone; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 text-sm text-[#a1a1a1]">
      <Icon className="w-4 h-4 mt-0.5 text-[#71717a] shrink-0" />
      <span className="min-w-0">
        <span className="block text-[#71717a] text-xs mb-0.5">{label}</span>
        {children}
      </span>
    </div>
  );
}

export const OrganizationsView = ({ title, orgs }: { title: string; orgs: Organization[] }) => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-bold text-[#d4d4d4]">{title}</h2>
          <p className="text-sm text-[#a1a1a1] mt-1">المنظمات العاملة في محافظة أبين</p>
        </div>
        <Badge variant="primary">{orgs.length} منظمة</Badge>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {orgs.map((org) => (
          <Card key={org.id} className="p-5 flex flex-col gap-4 hover:-translate-y-0.5">
            <div className="flex items-start gap-3">
              <OrgLogo org={org} />
              <div className="min-w-0">
                <h3 className="font-bold text-[#d4d4d4] leading-snug">{org.name}</h3>
                <Badge variant="info" className="mt-1.5">
                  {org.typeLabel}
                </Badge>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-sm">
                <span className="block text-[#71717a] text-xs mb-0.5">القطاعات</span>
                <span className="text-[#d4d4d4] leading-relaxed">{org.sectors}</span>
              </div>
              <div className="text-sm">
                <span className="block text-[#71717a] text-xs mb-0.5">المناطق المستهدفة (مجال الاهتمام)</span>
                <span className="text-[#d4d4d4] leading-relaxed">{org.districts}</span>
              </div>
            </div>

            <div className="border-t border-[#333333] pt-3 mt-auto space-y-2">
              {org.phone && (
                <Field icon={Phone} label="الخط الساخن / الهاتف">
                  {org.tel ? (
                    <a href={`tel:${org.tel}`} className="hover:text-[#87a9ff]">
                      {org.phone}
                    </a>
                  ) : (
                    org.phone
                  )}
                </Field>
              )}
              {org.email &&
                org.email.split(',').map((e) => (
                  <Field key={e} icon={Mail} label="البريد الإلكتروني">
                    <a href={`mailto:${e.trim()}`} className="hover:text-[#87a9ff] break-all">
                      {e.trim()}
                    </a>
                  </Field>
                ))}
              {org.website && (() => {
                let safeSite = '';
                try {
                  const u = new URL(org.website);
                  if (u.protocol === 'http:' || u.protocol === 'https:') safeSite = u.href;
                } catch {
                  safeSite = '';
                }
                return safeSite ? (
                  <Field icon={Globe} label="المنصة / الموقع">
                    <a href={safeSite} target="_blank" rel="noreferrer" className="hover:text-[#87a9ff] break-all">
                      {safeSite}
                    </a>
                  </Field>
                ) : null;
              })()}
              <Field icon={MapPin} label="العنوان التنسيقي">
                {org.address}
              </Field>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};
