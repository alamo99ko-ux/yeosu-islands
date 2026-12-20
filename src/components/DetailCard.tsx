import type { Island } from '../data/islands';

interface Props {
  island: Island | null;
  onClose: () => void;
}

const nf = new Intl.NumberFormat('ko-KR');

function fmtKm(v: number | null | undefined) {
  if (v === null || v === undefined || Number.isNaN(v)) return '미상';
  return `${v.toLocaleString('ko-KR', { maximumFractionDigits: 4 })} ㎢`;
}

export default function DetailCard({ island, onClose }: Props) {
  if (!island) {
    return (
      <div className="card detail-empty" role="status">
        <span aria-hidden="true">👆</span>
        <span>지도에서 섬 이름이나 핀을 누르면 주소·면적·인구·여수공항에서의 거리가 여기에 표시됩니다.</span>
      </div>
    );
  }

  const isIn = island.kind === '유인도';
  const gmapUrl = `https://www.google.com/maps/search/?api=1&query=${island.lat},${island.lon}`;
  const naverUrl = `https://map.naver.com/p/search/${encodeURIComponent(`${island.name} 여수`)}`;

  return (
    <section className="card detail-wrap" aria-live="polite" id="island-detail">
      <button type="button" className="detail-close" onClick={onClose} aria-label="선택 해제">
        ✕
      </button>
      <div className="detail-head">
        <div>
          <h2 className="detail-title">
            <span>{island.name}</span>
            <span className={`badge ${isIn ? 'in' : 'un'}`}>{island.kind}</span>
          </h2>
          <p className="detail-place">
            {island.zone} · {island.emd}
            {isIn && island.note ? ` · ${island.note}` : ''}
          </p>
        </div>
      </div>

      <dl className="detail-grid">
        <dt>주소</dt>
        <dd>{island.addr}</dd>

        <dt>면적</dt>
        <dd>
          <span className="big">{fmtKm(island.area_km2)}</span>
          {island.area_m2 ? (
            <>
              {' '}
              <span className="sub">
                · {nf.format(island.area_m2)} ㎡ · {nf.format(island.pyeong ?? 0)} 평
              </span>
            </>
          ) : (
            <span className="sub"> · 공식 자료에 면적 미기재</span>
          )}
        </dd>

        <dt>인구</dt>
        <dd>
          <span className="big">{nf.format(island.pop)}명</span>{' '}
          {isIn ? (
            <span className="sub">· {nf.format(island.hh)}가구 (2025-12-31 기준)</span>
          ) : (
            <span className="sub">· 무인도 (거주 인구 없음)</span>
          )}
        </dd>

        <dt>공항 거리</dt>
        <dd>
          <span className="big">{island.dist_km.toFixed(2)} km</span>{' '}
          <span className="sub">
            · {island.bearing_ko} 방위 ({island.bearing.toFixed(1)}°) · 여수공항 기준 직선거리
          </span>
        </dd>

        <dt>좌표</dt>
        <dd>
          {island.lat.toFixed(5)}, {island.lon.toFixed(5)}
          <span className="sub"> (위도, 경도)</span>
        </dd>

        {isIn ? (
          <>
            <dt>연륙·연도</dt>
            <dd>{island.note || '없음 (해상 교통)'}</dd>
          </>
        ) : (
          <>
            <dt>관리유형</dt>
            <dd>
              {island.mng || '미지정'}
              <span className="sub"> · 소유: {island.own || '미상'}</span>
            </dd>
            <dt>용도구분</dt>
            <dd>{island.prpos || '미상'}</dd>
            <dt>육지 거리</dt>
            <dd>
              {island.landDist !== null && island.landDist !== undefined
                ? `${island.landDist} km`
                : '미상'}
              {island.portNm ? (
                <span className="sub"> · {island.portNm}까지 {island.port} km</span>
              ) : null}
            </dd>
            <dt>관리번호</dt>
            <dd>{island.mngNo || '미상'}</dd>
          </>
        )}
      </dl>

      <div className="detail-actions">
        <a className="btn-primary" href={gmapUrl} target="_blank" rel="noopener noreferrer">
          <span aria-hidden="true">📍</span> Google 지도 앱에서 열기
        </a>
        <a className="btn-ghost" href={naverUrl} target="_blank" rel="noopener noreferrer">
          네이버 지도에서 보기
        </a>
      </div>
      <p className="detail-note">자료 출처: {island.src}</p>
    </section>
  );
}
