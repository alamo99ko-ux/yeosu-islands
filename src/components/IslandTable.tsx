import type { Island } from '../data/islands';

export type SortKey = 'dist' | 'area' | 'pop' | 'name';

interface Props {
  rows: Island[];
  selectedId: string | null;
  onPick: (island: Island) => void;
  sort: SortKey;
  onSortChange: (s: SortKey) => void;
  limit: number;
  onLoadMore: () => void;
}

const nf = new Intl.NumberFormat('ko-KR');

function areaText(o: Island) {
  if (o.area_km2 === null || o.area_km2 === undefined) return '미상';
  const km2 = o.area_km2.toLocaleString('ko-KR', { maximumFractionDigits: 4 });
  return `${km2}㎢`;
}

export default function IslandTable({
  rows,
  selectedId,
  onPick,
  sort,
  onSortChange,
  limit,
  onLoadMore,
}: Props) {
  const visible = rows.slice(0, limit);
  const rest = rows.length - visible.length;

  return (
    <section className="card" id="island-list">
      <div className="table-head">
        <h2>섬 목록</h2>
        <span className="spacer" />
        <label htmlFor="sort-select" className="sr-only">
          정렬 기준
        </label>
        <select
          id="sort-select"
          className="sort-select"
          value={sort}
          onChange={(e) => onSortChange(e.target.value as SortKey)}
        >
          <option value="dist">정렬: 공항 거리순</option>
          <option value="area">정렬: 면적 큰 순</option>
          <option value="pop">정렬: 인구 많은 순</option>
          <option value="name">정렬: 이름 가나다순</option>
        </select>
      </div>

      <div className="table-wrap">
        <table className="islands">
          <thead>
            <tr>
              <th scope="col">이름</th>
              <th scope="col">구분</th>
              <th scope="col">주소</th>
              <th scope="col" className="num">
                면적
              </th>
              <th scope="col" className="num">
                인구
              </th>
              <th scope="col" className="num">
                공항 거리(km)
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td className="empty-row" colSpan={6}>
                  조건에 맞는 섬이 없습니다. 검색어나 필터를 바꿔 보세요.
                </td>
              </tr>
            ) : (
              visible.map((o) => (
                <tr
                  key={o.id}
                  className={o.id === selectedId ? 'selected' : undefined}
                  onClick={() => onPick(o)}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onPick(o);
                    }
                  }}
                  aria-selected={o.id === selectedId}
                >
                  <td className="name">
                    {o.name}
                    <span className="emd">{o.emd}</span>
                  </td>
                  <td>
                    <span className={`kind ${o.kind === '유인도' ? 'in' : 'un'}`}>{o.kind}</span>
                  </td>
                  <td className="addr">{o.addr.replace('전남광주통합특별시 여수시 ', '여수시 ')}</td>
                  <td className="num">{areaText(o)}</td>
                  <td className="num">{o.kind === '유인도' ? `${nf.format(o.pop)}명` : '0명'}</td>
                  <td className="num">{o.dist_km.toFixed(2)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="table-foot">
        <span>
          {rows.length.toLocaleString()}곳 중 {visible.length.toLocaleString()}곳 표시
        </span>
        {rest > 0 && (
          <button type="button" className="load-more" onClick={onLoadMore}>
            {Math.min(rest, 60)}곳 더 보기
          </button>
        )}
      </div>
    </section>
  );
}
