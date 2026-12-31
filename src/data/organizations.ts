// AUTO-GENERATED from ref/international_organizations_abyan.xlsx
// المصدر الفعلي للبيانات: organizations.json (مشترك بين الواجهة والخادم).
import raw from './organizations.json';

export interface Organization {
  id: string;
  name: string;
  type: 'un' | 'intl';
  typeLabel: string;
  sectors: string;
  districts: string;
  phone: string;
  tel: string;
  email?: string;
  website?: string;
  address: string;
  logo?: string;
}

export const unOrganizations = raw.un as Organization[];
export const intlOrganizations = raw.intl as Organization[];
