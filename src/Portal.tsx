import { useState, useEffect, lazy, Suspense } from 'react';
import {
  LayoutDashboard,
  TableProperties,
  Map,
  Briefcase,
  FileText,
  BookOpen,
  Settings,
  Users,
  LogIn,
  Home,
  Newspaper,
  Target,
  HelpCircle,
  Mail,
  FilePlus,
  SlidersHorizontal,
  Landmark,
  Globe,
  ClipboardList,
  MapPin,
  Activity,
  ShieldCheck,
  MessageSquareWarning,
  Lightbulb,
  Bot,
  GitBranch,
  Handshake,
  Gauge,
  FileBarChart,
  SearchCheck,
  Landmark as LandmarkIcon,
} from 'lucide-react';
import { useProjects } from './store';
import { Button } from './components/ui';
import { Logo } from './components/Logo';
import { AuthProvider, useAuth, usePermissions } from './auth';
import { LoginModal } from './components/LoginModal';
import { HomeView } from './components/Dashboard';
const GovernorateDashboard = lazy(() => import('./components/GovernorateDashboard').then(m => ({ default: m.GovernorateDashboard })));
const ProjectsDirectoryView = lazy(() => import('./components/ProjectsDirectory').then(m => ({ default: m.ProjectsDirectoryView })));
const DistrictMapView = lazy(() => import('./components/DistrictMap').then(m => ({ default: m.DistrictMapView })));
import DistrictView from './components/DistrictView';
import { OrganizationsView } from './components/OrganizationsView';
const ReportsView = lazy(() => import('./components/Reports').then(m => ({ default: m.ReportsView })));
const AdminView = lazy(() => import('./components/Admin').then(m => ({ default: m.AdminView })));
const PublicationsManagerView = lazy(() => import('./components/Admin').then(m => ({ default: m.PublicationsManagerView })));
const NewsManagerView = lazy(() => import('./components/Admin').then(m => ({ default: m.NewsManagerView })));
const UsersView = lazy(() => import('./components/UsersView').then(m => ({ default: m.UsersView })));
const SystemView = lazy(() => import('./components/SystemView').then(m => ({ default: m.SystemView })));
import { RolesView } from './components/RolesView';
import { ComplaintsView } from './components/ComplaintsView';
import { ProposalsView } from './components/ProposalsView';
const PublicationsView = lazy(() => import('./components/PublicationsView'));
import { StrategicGoalsView } from './components/StrategicGoalsView';
import { FaqView } from './components/FaqView';
const ContactView = lazy(() => import('./components/ContactView').then(m => ({ default: m.ContactView })));
import { NavMenu, type NavItem } from './components/NavMenu';
import { MobileHeader } from './components/mobile/MobileHeader';
import { MobileDrawer } from './components/mobile/MobileDrawer';
import { unOrganizations, intlOrganizations } from './data/organizations';
import { districts } from './data/districts';
import BriefTicker from './components/BriefTicker';
import { NewsDetailView } from './components/NewsDetailView';
import { listNews, type NewsPost } from './lib/newsApi';
import ErrorBoundary from './components/ErrorBoundary';
const AdvisorChat = lazy(() => import('./components/AdvisorChat').then(m => ({ default: m.AdvisorChat })));
const LifecycleView = lazy(() => import('./components/LifecycleView').then(m => ({ default: m.LifecycleView })));
const ApprovalBoardView = lazy(() => import('./components/LifecycleView').then(m => ({ default: m.ApprovalBoardView })));
const PartnersView = lazy(() => import('./components/PartnersView').then(m => ({ default: m.PartnersView })));
const DataQualityView = lazy(() => import('./components/DataQualityView').then(m => ({ default: m.DataQualityView })));
const MonthlyReportView = lazy(() => import('./components/MonthlyReportView').then(m => ({ default: m.MonthlyReportView })));
const TrackRequestView = lazy(() => import('./components/TrackRequestView').then(m => ({ default: m.TrackRequestView })));

interface NavGroup {
  id: string;
  label: string;
  icon: typeof Home;
  roles?: string[];
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'main',
    label: 'الرئيسية',
    icon: Home,
    items: [
      { id: 'home', name: 'الرئيسية', icon: Home },
      { id: 'dashboard', name: 'لوحة القيادة', icon: LayoutDashboard },
    ],
  },
  {
    id: 'districts',
    label: 'المديريات',
    icon: MapPin,
    items: districts.map((d) => ({
      id: `district-${d.id}`,
      name: `مديرية ${d.name}`,
      icon: MapPin,
    })),
  },
  {
    id: 'needs',
    label: 'المشاريع والإحتياجات',
    icon: ClipboardList,
    items: [
      { id: 'projects', name: 'دليل المشاريع', icon: TableProperties },
      { id: 'lifecycle', name: 'دورة حياة المشروع', icon: GitBranch },
      { id: 'approval', name: 'لوحة الاعتماد', icon: LandmarkIcon, perm: 'projects:view' },
      { id: 'map', name: 'الخريطة والتحليل', icon: Map },
      { id: 'reports', name: 'التقرير التحليلي', icon: FileText },
      { id: 'monthly-report', name: 'التقرير الشهري', icon: FileBarChart, perm: 'reports:view' },
      { id: 'goals', name: 'الأهداف الاستراتيجية', icon: Target },
    ],
  },
  {
    id: 'partners',
    label: 'الشراكات',
    icon: Briefcase,
    items: [
      { id: 'orgs-un', name: 'المنظمات الأممية', icon: Landmark },
      { id: 'orgs-intl', name: 'المنظمات الدولية', icon: Globe },
      { id: 'commitments', name: 'التعهدات والمواءمة', icon: Handshake, perm: 'partners:view' },
    ],
  },
  {
    id: 'publications',
    label: 'الإصدارات والمستجدات',
    icon: BookOpen,
    items: [
      { id: 'publications', name: 'الإصدارات', icon: BookOpen },
    ],
  },
  {
    id: 'support',
    label: 'الدعم',
    icon: HelpCircle,
    items: [
      { id: 'faq', name: 'الأسئلة الشائعة', icon: HelpCircle },
      { id: 'contact', name: 'تواصل معنا', icon: Mail },
      { id: 'track', name: 'تتبّع الطلب', icon: SearchCheck },
    ],
  },
  {
    id: 'advisor',
    label: 'المستشار الذكي',
    icon: Bot,
    roles: ['super_admin', 'admin', 'content_editor', 'governorate_coordinator', 'local_authority', 'donor', 'planning_officer', 'viewer'],
    items: [
      { id: 'advisor', name: 'المستشار الاستراتيجي', icon: Bot },
    ],
  },
  {
    id: 'admin',
    label: 'الإدارة',
    icon: SlidersHorizontal,
    items: [
      { id: 'admin', name: 'لوحة تحكم المشاريع', icon: Settings, perm: 'projects:update' },
      { id: 'users', name: 'المستخدمون', icon: Users, perm: 'users:manage' },
      { id: 'roles', name: 'الأدوار والصلاحيات', icon: ShieldCheck, perm: 'roles:manage' },
      { id: 'manage-publications', name: 'إدارة الإصدارات', icon: FilePlus, perm: 'publications:manage' },
      { id: 'manage-news', name: 'إدارة المستجدات', icon: Newspaper, perm: 'news:manage' },
      { id: 'complaints', name: 'الشكاوي', icon: MessageSquareWarning, perm: 'complaints:view' },
      { id: 'proposals', name: 'مقترحات المواطنين', icon: Lightbulb, perm: 'proposals:view' },
      { id: 'data-quality', name: 'اكتمال البيانات', icon: Gauge, perm: 'reports:view' },
      { id: 'system', name: 'صحة المنصة', icon: Activity, perm: 'system:view' },
    ],
  },
];

const App = () => (
  <AuthProvider>
    <Shell />
  </AuthProvider>
);

const useScrolledPast = (threshold = 4) => {
  const [past, setPast] = useState(false);
  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        setPast(window.scrollY > threshold);
        ticking = false;
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [threshold]);
  return past;
};

const Shell = () => {
  const [activeTab, setActiveTab] = useState('home');
  const [focusDistrict, setFocusDistrict] = useState<string | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { projects, addProject, updateProject, deleteProject, resetData, reload, ready, error } = useProjects();
  const { user, logout } = useAuth();
  const { can } = usePermissions();
  const [news, setNews] = useState<NewsPost[]>([]);
  const scrolled = useScrolledPast();

  useEffect(() => {
    listNews()
      .then(setNews)
      .catch(() => {});
  }, []);

  const visibleGroups = NAV_GROUPS
    .map((g) => ({ ...g, items: g.items.filter((it) => !it.perm || can(it.perm)) }))
    .filter((g) => g.items.length > 0)
    .filter((g) => !g.roles || (user && g.roles.includes(user.role)));

  const allTabIds = visibleGroups.flatMap((g) => g.items.map((i) => i.id));
  const effectiveTab = allTabIds.includes(activeTab) || activeTab.startsWith('news:') ? activeTab : 'home';
  const isFullScreen = effectiveTab !== 'home';

  useEffect(() => {
    if (!isFullScreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveTab('home');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullScreen]);

  return (
    <div className="min-h-screen bg-[#2a2a2a] flex flex-col">
      <a href="#main-content" className="skip-link">
        تخطّي إلى المحتوى
      </a>

      <MobileHeader
        onMenuClick={() => setDrawerOpen(true)}
        onLogoClick={() => setActiveTab('home')}
        onLoginClick={() => setLoginOpen(true)}
        user={user}
        projectCount={projects.length}
      />

      <MobileDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        groups={visibleGroups}
        activeId={effectiveTab}
        onSelect={setActiveTab}
        user={user}
        onLogout={logout}
        onLogin={() => setLoginOpen(true)}
      />

      <div className={`no-print sticky top-0 z-50 bg-[#1f1f1f]/80 backdrop-blur-lg border-b border-[#3e3e3e]/60 transition-shadow hidden lg:block ${scrolled ? 'shadow-md' : 'shadow-sm'}`}>
        <header className="no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {isFullScreen && (
              <Button icon={Home} variant="ghost" className="text-[#87a9ff] hover:bg-[rgba(8,66,160,0.1)] ms-2" onClick={() => setActiveTab('home')}>
                رجوع للرئيسية
              </Button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="flex items-center gap-3 group outline-none focus-visible:ring-2 focus-visible:ring-[#0842A0] rounded-xl"
              aria-label="العودة إلى الرئيسية"
            >
              <Logo size={40} className="shadow-lg rounded-xl transition-transform duration-300 group-hover:scale-105" />
              <div className="text-right">
                <h1 className="text-lg font-bold text-[#d4d4d4] leading-tight">أبين للتنمية</h1>
                <p className="text-xs text-[#b8b8b8]">البوابة التفاعلية 2026</p>
              </div>
            </button>
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline-flex text-xs font-medium text-[#87a9ff] bg-[rgba(8,66,160,0.1)] px-3 py-1.5 rounded-full border border-[rgba(8,66,160,0.25)]">
                {projects.length} مشروع
              </span>
              {user ? (
                <div className="flex items-center gap-2 no-print">
                  <div className="hidden sm:flex flex-col items-end leading-tight">
                    <span className="text-sm font-semibold text-[#d4d4d4]">{user.display_name || user.username}</span>
                    <span className="text-xs text-[#87a9ff]">{user.role_name}</span>
                  </div>
                  <div className="w-8 h-8 rounded-full bg-[rgba(8,66,160,0.15)] flex items-center justify-center text-[#87a9ff] font-bold">
                    {(user.display_name || user.username).charAt(0)}
                  </div>
                  <Button variant="ghost" onClick={logout} className="text-[#b8b8b8]">
                    خروج
                  </Button>
                </div>
              ) : (
                <Button icon={LogIn} variant="ghost" className="text-[#b8b8b8]" onClick={() => setLoginOpen(true)}>
                  دخول
                </Button>
              )}
              <div className="hidden sm:flex flex-row items-center gap-2 border-s border-[#3e3e3e]/70 ps-2">
                <img
                  src="/logos/supporter1.jpg"
                  alt="الجهة الداعمة الأولى"
                  loading="lazy"
                  className="h-10 w-auto flex-shrink-0 object-contain rounded-md bg-[#252525]/70 px-1.5 py-1"
                />
                <img
                  src="/logos/supporter2.png"
                  alt="الجهة الداعمة الثانية"
                  loading="lazy"
                  className="h-10 w-auto flex-shrink-0 object-contain rounded-md bg-[#252525]/70 px-1.5 py-1"
                />
              </div>
             </div>
          </div>
        </div>
      </header>

        {!isFullScreen && (
          <nav className="no-print">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex gap-1 flex-wrap py-2">
                {visibleGroups.map((g) => (
                  <NavMenu
                    key={g.id}
                    label={g.label}
                    icon={g.icon}
                    items={g.items}
                    activeId={effectiveTab}
                    onSelect={setActiveTab}
                  />
                ))}
              </div>
            </div>
          </nav>
        )}

        {!isFullScreen && (
          <ErrorBoundary>
            <BriefTicker posts={news} onSelect={(p) => setActiveTab('news:' + p.id)} />
          </ErrorBoundary>
        )}
      </div>

      <main id="main-content" tabIndex={-1} className={`flex-1 w-full ${isFullScreen ? 'px-4 sm:px-6 lg:px-8 py-6' : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8'}`}>
        <ErrorBoundary>
          {!ready ? (
            <div className="flex flex-col items-center justify-center py-32 text-[#71717a]">
              <div className="w-10 h-10 border-4 border-[rgba(8,66,160,0.25)] border-t-[#0842A0] rounded-full animate-spin mb-4" />
              <p className="text-sm">جارٍ تحميل بيانات المشاريع...</p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-32 text-[#ffb4ab]">
              <p className="text-sm font-medium">تعذر الاتصال بقاعدة البيانات</p>
              <p className="text-xs text-[#71717a] mt-1">{error}</p>
              <p className="text-xs text-[#71717a] mt-2">تأكد من تشغيل خادم الـ API (npm run server)</p>
            </div>
          ) : (
            <Suspense fallback={
              <div className="flex flex-col items-center justify-center py-32 text-[#71717a]">
                <div className="w-10 h-10 border-4 border-[rgba(8,66,160,0.25)] border-t-[#0842A0] rounded-full animate-spin mb-4" />
                <p className="text-sm">جارٍ تحميل...</p>
              </div>
            }>
              {effectiveTab === 'home' && (
                <HomeView news={news} onOpenNews={(id) => setActiveTab('news:' + id)} />
              )}
              {effectiveTab === 'dashboard' && (
                <GovernorateDashboard
                  projects={projects}
                  onSelectDistrict={(id) => setActiveTab('district-' + id)}
                />
              )}
              {effectiveTab === 'projects' && (
                <ProjectsDirectoryView
                  projects={projects}
                  focusDistrict={focusDistrict}
                  onClearFocus={() => setFocusDistrict(null)}
                />
              )}
              {effectiveTab === 'lifecycle' && <LifecycleView projects={projects} reload={reload} />}
              {effectiveTab === 'approval' && <ApprovalBoardView projects={projects} />}
              {effectiveTab === 'monthly-report' && <MonthlyReportView />}
              {effectiveTab === 'commitments' && <PartnersView />}
              {effectiveTab === 'track' && <TrackRequestView />}
              {effectiveTab === 'data-quality' && <DataQualityView />}
              {effectiveTab === 'map' && (
                <DistrictMapView
                  projects={projects}
                  onSelectDistrict={(d) => {
                    setFocusDistrict(d);
                    setActiveTab('projects');
                  }}
                />
              )}
              {effectiveTab.startsWith('district-') && (
                <DistrictView districtId={effectiveTab.replace('district-', '')} />
              )}
              {effectiveTab === 'orgs-un' && <OrganizationsView title="المنظمات الأممية" orgs={unOrganizations} />}
              {effectiveTab === 'orgs-intl' && <OrganizationsView title="المنظمات الدولية" orgs={intlOrganizations} />}
              {effectiveTab === 'reports' && <ReportsView projects={projects} />}
              {effectiveTab === 'publications' && <PublicationsView />}
              {effectiveTab.startsWith('news:') && (
                <NewsDetailView id={effectiveTab.slice(5)} onBack={() => setActiveTab('home')} />
              )}
              {effectiveTab === 'goals' && <StrategicGoalsView />}
              {effectiveTab === 'faq' && <FaqView />}
              {effectiveTab === 'contact' && <ContactView />}
              {effectiveTab === 'manage-publications' && <PublicationsManagerView />}
              {effectiveTab === 'manage-news' && <NewsManagerView />}
              {effectiveTab === 'admin' && (
                <AdminView
                  projects={projects}
                  addProject={addProject}
                  updateProject={updateProject}
                  deleteProject={deleteProject}
                  resetData={resetData}
                  reload={reload}
                />
              )}
              {effectiveTab === 'users' && <UsersView />}
              {effectiveTab === 'roles' && <RolesView />}
              {effectiveTab === 'complaints' && <ComplaintsView />}
              {effectiveTab === 'proposals' && <ProposalsView />}
              {effectiveTab === 'system' && <SystemView />}
              {effectiveTab === 'advisor' && <AdvisorChat />}
            </Suspense>
          )}
        </ErrorBoundary>
      </main>

        {!isFullScreen && (
          <footer className="no-print border-t border-[#3e3e3e] bg-[#252525] mt-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
              <p className="text-sm text-[#b8b8b8]">© 2026 أبين للتنمية - جميع الحقوق محفوظة</p>
              <p className="text-xs text-[#71717a]">الخطة الاستراتيجية لمحافظة أبين 2026 - 2031</p>
            </div>
          </div>
        </footer>
      )}

      <LoginModal open={loginOpen} onClose={() => setLoginOpen(false)} />
    </div>
  );
};

export default App;
