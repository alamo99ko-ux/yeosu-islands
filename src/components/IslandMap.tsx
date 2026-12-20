import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { AIRPORT, ZONES, type Island } from '../data/islands';

export interface ViewRequest {
  id: number;
  bounds?: [[number, number], [number, number]];
  center?: [number, number];
  zoom?: number;
}

interface Props {
  islands: Island[];
  selectedId: string | null;
  onSelect: (island: Island) => void;
  viewRequest: ViewRequest;
  zoneBounds: Record<string, [[number, number], [number, number]]>;
  allBounds: [[number, number], [number, number]];
}

const RING_KM = [10, 20, 30, 50];

export default function IslandMap({
  islands,
  selectedId,
  onSelect,
  viewRequest,
  zoneBounds,
  allBounds,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef<Map<string, { marker: L.CircleMarker; island: Island }>>(new Map());
  const onSelectRef = useRef(onSelect);
  const selectedIdRef = useRef(selectedId);

  onSelectRef.current = onSelect;
  selectedIdRef.current = selectedId;

  const applyLabelVisibility = () => {
    const map = mapRef.current;
    if (!map) return;
    const zoom = map.getZoom();
    markersRef.current.forEach(({ marker, island }) => {
      const el = marker.getTooltip()?.getElement();
      if (!el) return;
      const area = island.area_m2 ?? 0;
      let show: boolean;
      if (island.kind === '유인도') {
        show = true;
      } else if (island.id === selectedIdRef.current) {
        show = true;
      } else if (zoom >= 13.1) {
        show = true;
      } else if (zoom >= 11.6 && area >= 30000) {
        show = true;
      } else if (zoom >= 10.8 && area >= 150000) {
        show = true;
      } else {
        show = false;
      }
      el.classList.toggle('lbl-hidden', !show);
      el.classList.toggle('sel', island.id === selectedIdRef.current);
    });
  };

  /* ---------- init map once ---------- */
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [34.45, 127.55],
      zoom: 9,
      minZoom: 7,
      maxZoom: 17,
      zoomControl: false,
      attributionControl: true,
    });
    mapRef.current = map;
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    map.attributionControl.setPrefix(false);

    const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    });
    const esri = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 18,
        attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
      },
    );
    osm.addTo(map);
    L.control.layers({ '일반 지도': osm, '위성 지도': esri }, undefined, {
      position: 'topright',
      collapsed: false,
    }).addTo(map);

    /* distance rings around the airport */
    const ringStyle: L.PolylineOptions = {
      color: '#0b5f6b',
      weight: 1.4,
      opacity: 0.65,
      dashArray: '5 7',
      fill: false,
      interactive: false,
    };
    RING_KM.forEach((km) => {
      L.circle([AIRPORT.lat, AIRPORT.lon], { ...ringStyle, radius: km * 1000 }).addTo(map);
      const labelLat = AIRPORT.lat + (km * 1000) / 111320;
      L.marker([labelLat, AIRPORT.lon], {
        interactive: false,
        keyboard: false,
        icon: L.divIcon({
          className: '',
          html: `<span class="ring-label">${km}km</span>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
      }).addTo(map);
    });

    /* airport marker */
    L.marker([AIRPORT.lat, AIRPORT.lon], {
      zIndexOffset: 1000,
      icon: L.divIcon({
        className: '',
        html: '<div class="airport-pin"><span class="plane">✈️</span>여수공항</div>',
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      }),
    })
      .bindTooltip('여수공항 (34.8402°N, 127.6140°E)', { direction: 'bottom', offset: [0, 14] })
      .addTo(map);

    const layer = L.layerGroup().addTo(map);
    layerRef.current = layer;

    map.fitBounds(allBounds, { padding: [26, 26] });
    map.on('zoomend', applyLabelVisibility);

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.off('zoomend', applyLabelVisibility);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      markersRef.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- draw markers for the filtered islands ---------- */
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markersRef.current.clear();

    islands.forEach((island) => {
      const isIn = island.kind === '유인도';
      const marker = L.circleMarker([island.lat, island.lon], {
        radius: isIn ? 7 : 4.5,
        color: '#ffffff',
        weight: isIn ? 2 : 1,
        fillColor: isIn ? '#0e7490' : '#f59e0b',
        fillOpacity: isIn ? 0.95 : 0.9,
      });
      marker.bindTooltip(island.name, {
        permanent: true,
        direction: 'right',
        offset: [isIn ? 8 : 5, 0],
        className: `island-label ${isIn ? 'in' : 'un'}`,
        opacity: 1,
      });
      marker.on('click', () => {
        onSelectRef.current(island);
      });
      marker.addTo(layer);
      markersRef.current.set(island.id, { marker, island });
    });

    // selected styling & label refresh (next frame so tooltips have DOM)
    window.setTimeout(() => {
      const sel = selectedIdRef.current;
      markersRef.current.forEach(({ marker, island }) => {
        const isSel = island.id === sel;
        const isIn = island.kind === '유인도';
        marker.setStyle({
          radius: isSel ? (isIn ? 10.5 : 8) : isIn ? 7 : 4.5,
          weight: isSel ? 3 : isIn ? 2 : 1,
          color: isSel ? '#083b45' : '#ffffff',
          fillColor: isIn ? '#0e7490' : '#f59e0b',
          fillOpacity: 1,
        });
        if (isSel) marker.bringToFront();
      });
      applyLabelVisibility();
    }, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [islands]);

  /* ---------- selection changes ---------- */
  useEffect(() => {
    markersRef.current.forEach(({ marker, island }) => {
      const isSel = island.id === selectedId;
      const isIn = island.kind === '유인도';
      marker.setStyle({
        radius: isSel ? (isIn ? 10.5 : 8) : isIn ? 7 : 4.5,
        weight: isSel ? 3 : isIn ? 2 : 1,
        color: isSel ? '#083b45' : '#ffffff',
        fillColor: isIn ? '#0e7490' : '#f59e0b',
        fillOpacity: 1,
      });
      if (isSel) marker.bringToFront();
    });
    applyLabelVisibility();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  /* ---------- requested view changes ---------- */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !viewRequest.id) return;
    if (viewRequest.bounds) {
      map.fitBounds(viewRequest.bounds, { padding: [28, 28], animate: true });
    } else if (viewRequest.center) {
      const z = viewRequest.zoom ?? Math.max(map.getZoom(), 12.5);
      map.flyTo(viewRequest.center, z, { duration: 0.55 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewRequest.id]);

  return (
    <>
      <div className="map-wrap">
        <div ref={containerRef} className="map-canvas" aria-label="여수공항 남쪽 섬 지도" />
        <div className="map-views" role="group" aria-label="빠른 지역 보기">
          <button
            type="button"
            className="view-btn"
            onClick={() =>
              mapRef.current?.fitBounds(allBounds, { padding: [26, 26], animate: true })
            }
          >
            전체 보기
          </button>
          {ZONES.map((z) => (
            <button
              key={z}
              type="button"
              className="view-btn"
              onClick={() => mapRef.current?.fitBounds(zoneBounds[z], { padding: [30, 30], animate: true })}
            >
              {z.replace('삼산면(거문도·초도)', '거문도·초도').replace('남면·금오열도', '금오열도')}
            </button>
          ))}
        </div>
        <div className="legend" aria-hidden="true">
          <span>
            <i className="dot in" /> 유인도
          </span>
          <span>
            <i className="dot un" /> 무인도
          </span>
          <span>
            <i className="dot ring" /> 공항 기준 10·20·30·50km
          </span>
        </div>
      </div>
    </>
  );
}
