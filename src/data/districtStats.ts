// بيانات إحصائية لكل مديرية — مستخرَجة من ملف الإكسل:
// "البيانات إحصائية عن محافظة أبين ومديرياتها.xlsx" (مجلد ref)
// مرتبطة بكل مديرية عبر الاسم العربي (يطابق src/data/districts.ts).

export interface DistrictStat {
  district: string;
  area: number; // مساحة المديرية (كم²)
  nature: string; // الطبيعة الجغرافية
  population: number; // عدد السكان
  males: number; // عدد الذكور
  females: number; // عدد الإناث
  students: number; // عدد الطلاب
  farmers: number; // عدد المزارعين
  fishermen: number; // عدد الصيادين
  displaced: number; // عدد النازحين التقريبي
}

export const districtStats: DistrictStat[] = [
  { district: 'زنجبار', area: 300, nature: 'ساحلية / سهلية', population: 38024, males: 19500, females: 18524, students: 10000, farmers: 1500, fishermen: 2407, displaced: 11740 },
  { district: 'خنفر', area: 2190, nature: 'ساحلية / زراعية', population: 150000, males: 76000, females: 74000, students: 35000, farmers: 8000, fishermen: 9358, displaced: 20460 },
  { district: 'لودر', area: 1200, nature: 'جبلية / سهلية', population: 100000, males: 51000, females: 49000, students: 25000, farmers: 5000, fishermen: 0, displaced: 3910 },
  { district: 'مودية', area: 1000, nature: 'جبلية / سهلية', population: 50000, males: 25500, females: 24500, students: 12000, farmers: 3000, fishermen: 0, displaced: 2170 },
  { district: 'المحفد', area: 2500, nature: 'جبلية', population: 30000, males: 15500, females: 14500, students: 7000, farmers: 1500, fishermen: 0, displaced: 870 },
  { district: 'أحور', area: 4300, nature: 'ساحلية', population: 40000, males: 20500, females: 19500, students: 9000, farmers: 3500, fishermen: 2405, displaced: 1090 },
  { district: 'جيشان', area: 1500, nature: 'جبلية', population: 20000, males: 10500, females: 9500, students: 4000, farmers: 1000, fishermen: 0, displaced: 650 },
  { district: 'سباح', area: 400, nature: 'جبلية', population: 25000, males: 12500, females: 12500, students: 5000, farmers: 1500, fishermen: 0, displaced: 350 },
  { district: 'رصد', area: 600, nature: 'جبلية', population: 80000, males: 40500, females: 39500, students: 18000, farmers: 2500, fishermen: 0, displaced: 520 },
  { district: 'سرار', area: 700, nature: 'جبلية', population: 35000, males: 18000, females: 17000, students: 8000, farmers: 1500, fishermen: 0, displaced: 430 },
  { district: 'الوضيع', area: 1751, nature: 'سهلية', population: 69976, males: 35500, females: 34476, students: 17000, farmers: 2062, fishermen: 0, displaced: 1300 },
];

export const statsByName = new Map(districtStats.map((s) => [s.district, s]));
