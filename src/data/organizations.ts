// AUTO-GENERATED from ref/international_organizations_abyan.xlsx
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

export const unOrganizations: Organization[] = [
  {
    "id": "wfp",
    "name": "برنامج الأغذية العالمي (WFP)",
    "type": "un",
    "typeLabel": "وكالة أممية",
    "sectors": "الأمن الغذائي، المساعدات النقدية الطارئة، التغذية",
    "districts": "كافة المديريات (زنجبار، خنفر، لودر، إلخ)",
    "phone": "8002020 (مجاني للشكاوى)",
    "tel": "8002020",
    "email": "WFP.Sanaa@wfp.org, yemen.procurement@wfp.org",
    "address": "عدن، خور مكسر، ساحل أبين",
    "logo": "/logos/wfp.png"
  },
  {
    "id": "unicef",
    "name": "منظمة اليونيسف (UNICEF)",
    "type": "un",
    "typeLabel": "وكالة أممية",
    "sectors": "المياه والإصحاح البيئي (WASH)، التعليم، صحة الطفل والتغذية",
    "districts": "خنفر، زنجبار، لودر، أحور، الوضيع",
    "phone": "02-234567 / 02-234568",
    "tel": "0223456702234568",
    "email": "yemen@unicef.org",
    "address": "عدن، خور مكسر، حي السفارات",
    "logo": "/logos/unicef.png"
  },
  {
    "id": "who",
    "name": "منظمة الصحة العالمية (WHO)",
    "type": "un",
    "typeLabel": "وكالة أممية",
    "sectors": "دعم المستشفيات والمراكز الصحية، مكافحة الأوبئة والمختبرات",
    "districts": "زنجبار (مستشفى الرازي)، خنفر، لودر",
    "phone": "غير متوفر (عبر مكتب الصحة بأبين)",
    "tel": "",
    "email": "emwroyem@who.int",
    "address": "عدن، خور مكسر، بجانب مكتب الصحة",
    "logo": "/logos/who.png"
  },
  {
    "id": "undp",
    "name": "برنامج الأمم المتحدة الإنمائي (UNDP)",
    "type": "un",
    "typeLabel": "وكالة أممية",
    "sectors": "سبل العيش، التأهيل الزراعي وقنوات الري بدلتـا أبين، النقد مقابل العمل",
    "districts": "خنفر، زنجبار، أحور",
    "phone": "02-234567 (تنسيق عبر وزارة التخطيط)",
    "tel": "02234567",
    "email": "registry.ye@undp.org",
    "address": "عدن، خور مكسر، حي ريمي",
    "logo": "/logos/undp.png"
  },
  {
    "id": "unhcr",
    "name": "مفوضية شؤون اللاجئين (UNHCR)",
    "type": "un",
    "typeLabel": "وكالة أممية",
    "sectors": "حماية النازحين، إدارة المخيمات، توزيع الإيواء والمواد غير الغذائية",
    "districts": "خنفر (مخيمات النازحين)، زنجبار",
    "phone": "738326326 (الخط الساخن القانوني)",
    "tel": "738326326",
    "email": "yemse@unhcr.org",
    "address": "عدن، خور مكسر، بجانب ساحل أبين",
    "logo": "/logos/unhcr.png"
  },
  {
    "id": "iom",
    "name": "منظمة الهجرة الدولية (IOM)",
    "type": "un",
    "typeLabel": "وكالة أممية",
    "sectors": "تتبع النزوح، مياه وإصحاح بيئي، الرعاية الصحية للمهاجرين والنازحين",
    "districts": "خنفر، أحور (المناطق الساحلية)، لودر",
    "phone": "تواصل ميداني عبر مكتب عدن",
    "tel": "",
    "email": "iomyemen@iom.int",
    "address": "عدن، خور مكسر، حي أكتوبر",
    "logo": "/logos/iom.png"
  },
  {
    "id": "unfpa",
    "name": "صندوق الأمم المتحدة للسكان (UNFPA)",
    "type": "un",
    "typeLabel": "وكالة أممية",
    "sectors": "الصحة الإنجابية، حماية المرأة، مراكز المساحات الآمنة",
    "districts": "زنجبار، خنفر، لودر",
    "phone": "غير متوفر (عبر اتحاد نساء اليمن)",
    "tel": "",
    "email": "yemen@unfpa.org",
    "address": "عدن، خور مكسر، حي الإنشاءات",
    "logo": "/logos/unfpa.png"
  }
];

export const intlOrganizations: Organization[] = [
  {
    "id": "irc",
    "name": "لجنة الإنقاذ الدولية (IRC)",
    "type": "intl",
    "typeLabel": "منظمة دولية",
    "sectors": "الصحة، التدريب، الحماية المجتمعية والتواصل الرقمي",
    "districts": "خنفر، لودر، الوضيع",
    "phone": "تنسيق ميداني بمستشفى لودر وخنفر",
    "tel": "",
    "email": "Yemen.CrisisResponse@rescue.org",
    "address": "عدن، خور مكسر، حي النصر",
    "logo": "/logos/irc.png"
  },
  {
    "id": "care",
    "name": "منظمة كير العالمية (CARE)",
    "type": "intl",
    "typeLabel": "منظمة دولية",
    "sectors": "المياه، الأمن الغذائي، التمكين الاقتصادي للمرأة",
    "districts": "خنفر، زنجبار، سرار، رصد",
    "phone": "02310731 / 02310729",
    "tel": "0231073102310729",
    "website": "https://care-tur-fcrm.care.org",
    "address": "عدن، مديرية دار سعد، حي الإنشاءات",
    "logo": "/logos/care.png"
  },
  {
    "id": "solidarites",
    "name": "منظمة تضامن إنترناشيونال (Solidarités)",
    "type": "intl",
    "typeLabel": "منظمة دولية",
    "sectors": "المياه والإصحاح البيئي، الأمن الغذائي الطارئ",
    "districts": "زنجبار، خنفر",
    "phone": "تواصل عبر مكتب عدن الإقليمي",
    "tel": "",
    "email": "yemen@solidarites.org",
    "address": "عدن، خور مكسر، حي السعادة",
    "logo": "/logos/solidarites.png"
  },
  {
    "id": "sfcg",
    "name": "منظمة البحث عن أرضية مشتركة (SFCG)",
    "type": "intl",
    "typeLabel": "منظمة دولية",
    "sectors": "فض النزاعات المجتمعية حول الموارد، بناء السلام",
    "districts": "خنفر، زنجبار",
    "phone": "تواصل ميداني عبر مكتب خور مكسر",
    "tel": "",
    "email": "yemen@sfcg.org",
    "address": "عدن، خور مكسر، حي السعادة",
    "logo": "/logos/sfcg.png"
  },
  {
    "id": "drc",
    "name": "المجلس الدنماركي للاجئين (DRC)",
    "type": "intl",
    "typeLabel": "منظمة دولية",
    "sectors": "الحماية القانونية، إدارة المخيمات، سبل العيش",
    "districts": "خنفر، زنجبار",
    "phone": "تواصل عبر لجان النازحين بالمديريات",
    "tel": "",
    "email": "yem-yemen@drc.ngo",
    "address": "عدن، خور مكسر، حي الأحمدي",
    "logo": "/logos/drc.png"
  },
  {
    "id": "acf",
    "name": "منظمة العمل لمكافحة الجوع (ACF)",
    "type": "intl",
    "typeLabel": "منظمة دولية",
    "sectors": "الصحة، التغذية العلاجية، المياه والإصحاح",
    "districts": "المحفد، أحور، جيشان",
    "phone": "عبر مكاتب الصحة بالمديريات المستهدفة",
    "tel": "",
    "email": "info@ye.actionagainsthunger.org",
    "address": "عدن، خور مكسر، حي ريمي",
    "logo": "/logos/acf.png"
  },
  {
    "id": "irw",
    "name": "منظمة الإغاثة الإسلامية عبر العالم (IRW)",
    "type": "intl",
    "typeLabel": "منظمة دولية",
    "sectors": "كفالة الأيتام، توزيعات رمضان الإغاثية، الأمن الغذائي",
    "districts": "خنفر، زنجبار",
    "phone": "عبر منسقي المديريات والمجتمع المحلي",
    "tel": "",
    "email": "info@islamic-relief.org.ye",
    "address": "عدن، خور مكسر، حي السفارات",
    "logo": "/logos/irw.png"
  }
];
