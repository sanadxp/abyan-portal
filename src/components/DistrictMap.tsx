import { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, GeoJSON, useMap } from 'react-leaflet';
import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Layers, Wallet, Users, ListFilter } from 'lucide-react';
import { DISTRICTS, formatNum, type Project } from '../data/meta';
import { avgBeneficiaries } from '../lib/stats';
import { Card, Badge, Button } from './ui';

interface Props {
  projects: Project[];
  onSelectDistrict?: (district: string) => void;
}

interface DistrictStat {
  name: string;
  count: number;
  cost: number;
  ben: number;
  stalled: number;
}

const COLOR_STOPS = ['#1a3a2a', '#1f4d3a', '#2a6650', '#358068', '#4db6ac', '#5cc4b8', '#6dd5ca'];

const ABYAN_BOUNDS: L.LatLngBoundsExpression = [
  [13.0, 45.05],
  [13.95, 46.75],
];

export const DistrictMapView = ({ projects, onSelectDistrict }: Props) => {
  const [geo, setGeo] = useState<GeoJSON.FeatureCollection | null>(null);
  const [geoError, setGeoError] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/abyan-districts.geojson')
      .then((r) => {
        if (!r.ok) throw new Error('no geojson');
        return r.json();
      })
      .then((data) => {
        if (!cancelled) setGeo(data);
      })
      .catch(() => {
        if (!cancelled) setGeoError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const stats = useMemo<DistrictStat[]>(() => {
    const groups = new Map<string, Project[]>();
    for (const p of projects) {
      const key = DISTRICTS.includes(p.district) ? p.district : 'أخرى / متعددة';
      const arr = groups.get(key) || [];
      arr.push(p);
      groups.set(key, arr);
    }
    return Array.from(groups.entries())
      .map(([name, items]) => ({
        name,
        count: items.length,
        cost: items.reduce((s, p) => s + (p.cost || 0), 0),
        ben: avgBeneficiaries(items),
        stalled: items.filter((p) => p.status === 'متعثر' || p.status === 'قيد التنفيذ').length,
      }))
      .sort((a, b) => b.cost - a.cost);
  }, [projects]);

  const statByName = useMemo(() => {
    const m = new Map<string, DistrictStat>();
    for (const s of stats) m.set(s.name, s);
    return m;
  }, [stats]);

  const maxCost = Math.max(1, ...stats.map((d) => d.cost));

  const maskFeature = useMemo<GeoJSON.Feature | null>(() => {
    if (!geo) return null;
    const holes: number[][][] = [];
    for (const f of geo.features) {
      const g = f.geometry;
      if (g.type === 'Polygon') holes.push(g.coordinates[0]);
      else if (g.type === 'MultiPolygon') g.coordinates.forEach((poly) => holes.push(poly[0]));
    }
    const world: number[][] = [
      [-85, -180],
      [85, -180],
      [85, 180],
      [-85, 180],
      [-85, -180],
    ];
    return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [world, ...holes] } };
  }, [geo]);

  const colorFor = (cost: number) => {
    const t = maxCost ? cost / maxCost : 0;
    const idx = Math.min(COLOR_STOPS.length - 1, Math.round(t * (COLOR_STOPS.length - 1)));
    return COLOR_STOPS[idx];
  };

  const geoStyle = (feature?: GeoJSON.Feature) => {
    const name = feature?.properties?.name as string;
    const isSel = selected === name;
    const cost = statByName.get(name)?.cost || 0;
    return {
      fillColor: colorFor(cost),
      weight: isSel ? 3 : 1.5,
      color: isSel ? '#0842A0' : '#3e3e3e',
      fillOpacity: 0.82,
    };
  };

  const selectedStat = selected ? statByName.get(selected) : null;

  return (
    <div className="space-y-6 animate-in">
      <div>
        <h2 className="text-2xl font-bold text-slate-800">الخريطة والتحليل الجغرافي</h2>
        <p className="text-sm text-slate-500 mt-1">التوزيع الجغرافي للاحتياجات عبر مديريات محافظة أبين — انقر على مديرية لعرض تفاصيلها.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-5 flex items-center gap-4">
          <div className="p-3 rounded-xl bg-emerald-100 text-emerald-600"><MapPin className="w-6 h-6" /></div>
          <div>
            <p className="text-sm text-slate-500">المديريات النشطة</p>
            <p className="text-2xl font-bold text-slate-800 tabular-nums">{stats.filter((s) => s.name !== 'أخرى / متعددة').length}</p>
          </div>
        </Card>
        <Card className="p-5 flex items-center gap-4">
          <div className="p-3 rounded-xl bg-amber-100 text-amber-600"><Wallet className="w-6 h-6" /></div>
          <div>
            <p className="text-sm text-slate-500">إجمالي التكلفة</p>
            <p className="text-2xl font-bold text-slate-800 tabular-nums">${formatNum(stats.reduce((s, d) => s + d.cost, 0))}</p>
          </div>
        </Card>
        <Card className="p-5 flex items-center gap-4">
          <div className="p-3 rounded-xl bg-blue-100 text-blue-600"><Users className="w-6 h-6" /></div>
          <div>
            <p className="text-sm text-slate-500">متوسط المستفيدين لكل مشروع</p>
            <p className="text-2xl font-bold text-slate-800 tabular-nums">{formatNum(avgBeneficiaries(projects))}</p>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-2 overflow-hidden lg:col-span-2">
          {geoError ? (
            <div className="h-[50vh] lg:h-[460px] flex items-center justify-center text-center text-slate-500 p-6">
              تعذّر تحميل طبقات الخريطة الجغرافية. يُعرض التحليل في القائمة أدناه.
            </div>
          ) : (
            <div className="h-[50vh] lg:h-[460px] rounded-xl overflow-hidden bg-[#1f1f1f]">
              <MapContainer center={[13.45, 45.85]} zoom={9} scrollWheelZoom={false} minZoom={8} maxZoom={13} style={{ height: '100%', width: '100%' }}>
                <TileLayer
                  attribution='&copy; CartoDB'
                  url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                  bounds={ABYAN_BOUNDS}
                  noWrap
                />
                {geo && maskFeature && (
                  <GeoJSON
                    data={maskFeature}
                    style={{ fillColor: '#1f1f1f', fillOpacity: 0.55, stroke: false, interactive: false, className: 'map-mask' }}
                  />
                )}
                {geo && (
                  <GeoJSON
                    data={geo}
                    style={geoStyle}
                    onEachFeature={(feature, layer) => {
                      const name = feature.properties?.name as string;
                      const st = statByName.get(name);
                      const cost = st?.cost || 0;
                      const t = maxCost ? cost / maxCost : 0;
                      const lightLabel = t > 0.6;
                      layer.bindTooltip(name, {
                        permanent: true,
                        direction: 'center',
                        className: 'district-label' + (lightLabel ? ' district-label--light' : ''),
                        opacity: 1,
                      });
                      layer.on('mouseover', () => {
                        (layer as L.Path).setStyle({
                          fillColor: '#0842A0',
                          color: '#0842A0',
                          weight: 2,
                          fillOpacity: 0.95,
                        });
                        layer.getTooltip()?.getElement()?.classList.add('district-label--active');
                      });
                      layer.on('mouseout', () => {
                        (layer as L.Path).setStyle(geoStyle(feature));
                        layer.getTooltip()?.getElement()?.classList.remove('district-label--active');
                      });
                      layer.on('click', () => setSelected(name));
                    }}
                  />
                )}
                {geo && <FitBounds geo={geo} />}
              </MapContainer>
            </div>
          )}
          <div className="flex items-center gap-3 px-3 py-2 text-xs text-slate-500">
            <Layers className="w-4 h-4" />
            <span>شدة اللون حسب إجمالي التكلفة التقديرية</span>
            <div className="flex-1 h-2 rounded-full" style={{ background: `linear-gradient(to left, ${COLOR_STOPS.join(',')})` }} />
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="text-lg font-bold text-slate-800 mb-4">تفاصيل المديرية</h3>
          {selectedStat ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-emerald-100 text-emerald-600"><MapPin className="w-4 h-4" /></div>
                <h4 className="font-bold text-slate-700 text-base">{selectedStat.name}</h4>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Mini label="المشاريع" value={formatNum(selectedStat.count)} />
                <Mini label="متعثرة/قيد التنفيذ" value={formatNum(selectedStat.stalled)} danger={selectedStat.stalled > 0} />
                <Mini label="التكلفة" value={`$${formatNum(Math.round(selectedStat.cost / 1000000))}M`} />
                <Mini label="متوسط المستفيدين" value={formatNum(selectedStat.ben)} />
              </div>
              <Button className="w-full" onClick={() => onSelectDistrict?.(selectedStat.name)}>
                عرض مشاريع المديرية
              </Button>
              <Button variant="ghost" className="w-full" onClick={() => setSelected(null)}>إلغاء التحديد</Button>
            </div>
          ) : (
            <div className="text-sm text-slate-500 space-y-3">
              <p>انقر على أي مديرية في الخريطة لعرض إحصائياتها.</p>
              <div className="flex items-center gap-2 text-xs">
                <ListFilter className="w-4 h-4" />
                <span>أو اختر من القائمة:</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {stats.map((s) => (
                  <button
                    key={s.name}
                    onClick={() => setSelected(s.name)}
                    className="px-2.5 py-1 text-xs rounded-full bg-slate-100 hover:bg-emerald-50 text-slate-700 border border-slate-200"
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      <Card className="p-6">
        <h3 className="text-lg font-bold text-slate-800 mb-5">ترتيب المديريات حسب الاحتياج التقديري</h3>
        <div className="space-y-4">
          {stats.map((d) => (
            <button
              key={d.name}
              onClick={() => setSelected(d.name)}
              className={`w-full text-right ${selected === d.name ? 'opacity-100' : 'opacity-90 hover:opacity-100'}`}
            >
              <div className="flex justify-between items-center mb-1.5">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-slate-400" />
                  <span className="font-bold text-slate-700 text-sm">{d.name}</span>
                  <Badge>{formatNum(d.count)} مشروع</Badge>
                  {d.stalled > 0 && <Badge variant="danger">{formatNum(d.stalled)} متعثر</Badge>}
                </div>
                <span className="text-sm font-bold text-slate-700 tabular-nums">${formatNum(d.cost)}</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
                <div className="h-3 rounded-full" style={{ width: `${(d.cost / maxCost) * 100}%`, background: colorFor(d.cost) }} />
              </div>
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
};

const Mini = ({ label, value, danger }: { label: string; value: string; danger?: boolean }) => (
  <div className="bg-slate-50 rounded-xl p-3">
    <p className="text-xs text-slate-400 mb-1">{label}</p>
    <p className={`text-sm font-bold ${danger ? 'text-red-600' : 'text-slate-700'}`}>{value}</p>
  </div>
);

function FitBounds({ geo }: { geo: GeoJSON.FeatureCollection }) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.geoJSON(geo).getBounds();
    map.fitBounds(bounds, { padding: [24, 24] });
    map.setMaxBounds(bounds.pad(0.15));
  }, [geo, map]);
  return null;
}
