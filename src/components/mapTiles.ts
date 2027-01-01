import L from 'leaflet';

export type BasemapId = 'osm' | 'satellite' | 'topo';

export interface BasemapSpec {
  id: BasemapId;
  label: string;
  url: string;
  attribution: string;
  maxZoom: number;
}

export const KEYLESS_BASEMAPS: Record<BasemapId, BasemapSpec> = {
  osm: {
    id: 'osm',
    label: 'Peta Jalan (OSM)',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  },
  satellite: {
    id: 'satellite',
    label: 'Satelit (Esri)',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
    maxZoom: 18,
  },
  topo: {
    id: 'topo',
    label: 'Topografi (Esri)',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ, TomTom, USGS',
    maxZoom: 18,
  },
};

export function createKeylessTileLayers() {
  const osm = L.tileLayer(KEYLESS_BASEMAPS.osm.url, {
    attribution: KEYLESS_BASEMAPS.osm.attribution,
    maxZoom: KEYLESS_BASEMAPS.osm.maxZoom,
  });
  const satellite = L.tileLayer(KEYLESS_BASEMAPS.satellite.url, {
    attribution: KEYLESS_BASEMAPS.satellite.attribution,
    maxZoom: KEYLESS_BASEMAPS.satellite.maxZoom,
  });
  const topo = L.tileLayer(KEYLESS_BASEMAPS.topo.url, {
    attribution: KEYLESS_BASEMAPS.topo.attribution,
    maxZoom: KEYLESS_BASEMAPS.topo.maxZoom,
  });

  return {
    defaultLayer: osm,
    baseMaps: {
      'Peta Jalan (OSM)': osm,
      'Satelit (Esri)': satellite,
      'Topografi (Esri)': topo,
    } as Record<string, L.TileLayer>,
  };
}
