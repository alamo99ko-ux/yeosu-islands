import { useMemo, useRef, useState } from 'react';
import { AIRPORT, ISLANDS, ZONES, type Island } from './data/islands';
import IslandMap, { type ViewRequest } from './components/IslandMap';
import DetailCard from './components/DetailCard';
import IslandTable, { type SortKey } from './components/IslandTable';

type KindFilter = 'all' | '유인도' | '무인도';
type Bounds = [[number, number], [number, number]];

const nf = new Intl.NumberFormat('ko-KR');

function computeBounds(list: Island[], pad = 0.02): Bounds {
  let minLat = 90;
  let maxLat = -90;
  let minLon = 180;
  let maxLon = -180;
  list.forEach((o) => {
    minLat = Math.min(minLat, o.lat);
    maxLat = Math.max(maxLat, o.lat);
    minLon = Math.min(minLon, o.lon);
    maxLon = Math.max(maxLon, o.lon);
  });
  return [
    [minLat - pad, minLon - pad],
    [maxLat + pad, maxLon + pad],
  ];
}

export default function App() {
  const [kind, setKind] = useState<KindFilter>('all');
  const [zone, setZone] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('dist');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [limit, setLimit] = useState(60);
  const viewSeq = useRef(0);
  const [viewRequest, setViewRequest] = useState<ViewRequest>({ id: 0 });
  const mapSectionRef = useRef<HTMLDivElement | null>(null);

  const counts = useMemo(
    () => ({
      all: ISLANDS.length,
      in: ISLANDS.filter((o) => o.kind === '유인도').length,
      un: ISLANDS.filter((o) => o.kind === '무인도').length,
      inPop: ISLANDS.filter((o) => o.kind === '유인도').reduce((s, o) => s + o.pop, 0),
    }),
    [],
  );

  const zoneBounds = useMemo(() => {
    const out: Record<string, Bounds> = {};
    ZONES.forEach((z) => {
      out[z] = computeBounds(
        ISLANDS.filter((o) => o.zone === z),
        0.018,
      );
    });
    return out;
  }, []);

  const allBounds = useMemo<Bounds>(() => {
    const b = computeBounds(ISLANDS, 0.02);
    return [
      [Math.min(b[0][0], AIRPORT.lat - 0.02), Math.min(b[0][1], AIRPORT.lon - 0.02)],
      [Math.max(b[1][0], AIRPORT.lat + 0.02), Math.max(b[1][1], AIRPORT.lon + 0.02)],
    ];
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ISLANDS.filter((o) => {
      if (kind !== 'all' && o.kind !== kind) return false;
      if (zone !== 'all' && o.zone !== zone) return false;
      if (q) {
        const hay = `${o.name} ${o.emd} ${o.addr} ${o.zone}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [kind, zone, query]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    switch (sort) {
      case 'area':
        arr.sort((a, b) => (b.area_m2 ?? -1) - (a.area_m2 ?? -1));
        break;
      case 'pop':
        arr.sort((a, b) => b.pop - a.pop || a.dist_km - b.dist_km);
        break;
      case 'name':
        arr.sort((a, b) => a.name.localeCompare(b.name, 'ko'));
        break;
      case 'dist':
      default:
        arr.sort((a, b) => a.dist_km - b.dist_km);
    }
    return arr;
  }, [filtered, sort]);

  const selected = useMemo(
    () => ISLANDS.find((o) => o.id === selectedId) ?? null,
    [selectedId],
  );

  const showZoneView = (z: string) => {
    viewSeq.current += 1;
    setViewRequest({ id: viewSeq.current, bounds: z === 'all' ? allBounds : zoneBounds[z] });
  };

  const changeKind = (k: KindFilter) => {
    setKind(k);
    setLimit(60);
  };

  const changeZone = (z: string) => {
    setZone(z);
    setLimit(60);
    showZoneView(z);
  };

  const selectFromMap = (island: Island) => {
    setSelectedId(island.id);
    window.requestAnimationFrame(() => {
      document.getElementById('island-detail')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  const pickFromTable = (island: Island) => {
    setSelectedId(island.id);
    viewSeq.current += 1;
    setViewRequest({
      id: viewSeq.current,
      center: [island.lat, island.lon],
      zoom: 13.2,
    });
    mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="app">
      <header className="hero">
        <div className="hero-inner">
          <span className="hero-kicker">✈️ 여수공항(34.8402°N) 남쪽 · 여수시 관할 도서</span>
          <h1>여수공항 남쪽 유인도·무인도 지도</h1>
          <p className="hero-sub">
            지도에서 섬 이름을 누르면 주소·면적·인구·유인도 구분과 여수공항에서의 직선거리를 보여줍니다.
            아래 목록은 거리·면적·인구·이름순으로 정렬할 수 있습니다.
          </p>
          <div className="hero-stats">
            <span className="hero-stat">
              전체 <strong>{nf.format(counts.all)}</strong>곳
            </span>
            <span className="hero-stat inhabited">
              유인도 <strong>{counts.in}</strong>
            </span>
            <span className="hero-stat uninhabited">
              무인도 <strong>{counts.un}</strong>
            </span>
            <span className="hero-stat">
              유인도 인구 <strong>{nf.format(counts.inPop)}</strong>명
            </span>
          </div>
        </div>
      </header>

      <section className="card filters" aria-label="검색과 필터">
        <div className="filter-row">
          <div className="seg" role="group" aria-label="유인도·무인도 필터">
            <button type="button" aria-pressed={kind === 'all'} onClick={() => changeKind('all')}>
              전체 <span className="cnt">{counts.all}</span>
            </button>
            <button type="button" aria-pressed={kind === '유인도'} onClick={() => changeKind('유인도')}>
              유인도 <span className="cnt">{counts.in}</span>
            </button>
            <button
              type="button"
              className="amber"
              aria-pressed={kind === '무인도'}
              onClick={() => changeKind('무인도')}
            >
              무인도 <span className="cnt">{counts.un}</span>
            </button>
          </div>
          <label className="search">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.6-3.6" />
            </svg>
            <span className="sr-only">섬 이름·주소 검색</span>
            <input
              type="search"
              placeholder="섬 이름·주소 검색 (예: 금오도, 화정면)"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(60);
              }}
            />
          </label>
        </div>
        <div className="zone-chips" role="group" aria-label="권역 필터">
          <button type="button" className="chip" aria-pressed={zone === 'all'} onClick={() => changeZone('all')}>
            전체 권역
          </button>
          {ZONES.map((z) => (
            <button
              key={z}
              type="button"
              className="chip"
              aria-pressed={zone === z}
              onClick={() => changeZone(z)}
            >
              {z}
            </button>
          ))}
          <span className="result-count">
            표시 {nf.format(filtered.length)}곳 · 유인도{' '}
            {filtered.filter((o) => o.kind === '유인도').length} · 무인도{' '}
            {filtered.filter((o) => o.kind === '무인도').length}
          </span>
        </div>
      </section>

      <section className="card map-panel" ref={mapSectionRef} aria-label="지도">
        <IslandMap
          islands={filtered}
          selectedId={selectedId}
          onSelect={selectFromMap}
          viewRequest={viewRequest}
          zoneBounds={zoneBounds}
          allBounds={allBounds}
        />
      </section>

      <DetailCard island={selected} onClose={() => setSelectedId(null)} />

      <div className="section">
        <IslandTable
          rows={sorted}
          selectedId={selectedId}
          onPick={pickFromTable}
          sort={sort}
          onSortChange={setSort}
          limit={limit}
          onLoadMore={() => setLimit((l) => l + 60)}
        />
      </div>

      <footer className="card footer-note">
        <strong>자료 안내</strong>
        <ul>
          <li>
            <b>유인도(42곳)</b>: 행정안전부·여수시 <i>유인도서현황</i>(2025-12-31 기준, 공공데이터포털 2026-09-18 등록). 면적·가구·인구·연륙 현황 포함. 여수시 전체 유인도 46곳 중 여수공항 위도(34.8402°N)보다 북쪽인 묘도·송도(율촌)·소늑도·대늑도 4곳은 제외했습니다.
          </li>
          <li>
            <b>무인도(258곳)</b>: 해양수산부 <i>무인도서 종합정보</i>(uii.mof.go.kr, 2026-12-20 조회) 여수시 277건 중 공항 남쪽의 이름 있는 무인도. 북쪽 12건과 명칭이 부여되지 않은 7건은 제외했습니다. 인구는 무인도 기준 0명입니다.
          </li>
          <li>
            <b>면적 미상 8곳</b>: 각신여, 작은여(삼산), 배치바위, 큰개섬, 호리도, 동암도, 고래여, 넙덕여 — 공식 자료에 면적이 없어 ‘미상’으로 표시했습니다(추정하지 않음).
          </li>
          <li>
            <b>위치</b>: 무인도 좌표는 해양수산부 공식 위·경도, 유인도 좌표는 카카오맵·구글맵의 섬(지명) 핀 좌표(복수 핀은 평균)입니다. 거리·방위는 여수공항(34.840208, 127.613959)에서의 직선거리(하버사인)입니다.
          </li>
          <li>
            <b>기준 행정구역 표기</b>: 자료에 표기된 ‘전남광주통합특별시 여수시’를 그대로 사용했습니다.
          </li>
        </ul>
      </footer>
    </div>
  );
}
