"use client";
import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { useDados, hora } from "./ui";
import { Icon } from "./icones";
import type { Dashboard } from "./demo";
type Route = {
  id: string;
  linha: string;
  destino: string;
  pontos: { lat: number; lon: number }[];
};
type Vehicle = Dashboard["mapa"][number];

export default function Mapa({
  vehicles,
  line,
  stop,
  onLine,
}: {
  vehicles: Vehicle[];
  line: string;
  stop: Dashboard["pontos"][number] | null;
  onLine: (line: string) => void;
}) {
  const container = useRef<HTMLDivElement>(null),
    map = useRef<L.Map | null>(null);
  const markers = useRef(new Map<string, L.Marker>()),
    routes = useRef<L.LayerGroup | null>(null);
  const selectedStop = useRef<L.CircleMarker | null>(null),
    initialized = useRef(false);
  const [zoom, setZoom] = useState(11);
  const [ready, setReady] = useState(false),
    [tileError, setTileError] = useState(false);
  const { data: shapes, error: routeError } = useDados<Route[]>(
    "/api/mapa",
    0,
    0,
  );
  const onLineRef = useRef(onLine);
  const stopId = stop?.stop_id,
    stopLat = stop?.lat,
    stopLon = stop?.lon,
    stopName = stop?.nome;
  useEffect(() => {
    onLineRef.current = onLine;
  }, [onLine]);
  useEffect(() => {
    if (!container.current) return;
    const instance = L.map(container.current, {
      zoomControl: false,
      scrollWheelZoom: false,
      minZoom: 9,
      maxZoom: 18,
      preferCanvas: true,
    }).setView([-22.94, -43.27], 11);
    map.current = instance;
    instance.on("zoomend", () => setZoom(instance.getZoom()));
    L.control.zoom({ position: "bottomright" }).addTo(instance);
    instance.attributionControl.setPrefix(false);
    const tiles = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
        maxZoom: 19,
      },
    ).addTo(instance);
    let loaded = 0;
    tiles.on("tileload", () => {
      loaded++;
      setTileError(false);
    });
    tiles.on("load", () => setTileError(loaded === 0));
    routes.current = L.layerGroup().addTo(instance);
    const observer = new ResizeObserver(() => instance.invalidateSize());
    observer.observe(container.current);
    setReady(true);
    const currentMarkers = markers.current;
    return () => {
      observer.disconnect();
      instance.remove();
      map.current = null;
      currentMarkers.clear();
      initialized.current = false;
    };
  }, []);
  useEffect(() => {
    if (!ready || !map.current) return;
    const groups = new Map<string, Vehicle[]>();
    for (const vehicle of vehicles) {
      const pixel = map.current.project([vehicle.lat, vehicle.lon], zoom);
      const key =
        zoom >= 15
          ? vehicle.id
          : `group-${zoom}-${Math.floor(pixel.x / 48)}-${Math.floor(pixel.y / 38)}`;
      const group = groups.get(key) ?? [];
      group.push(vehicle);
      groups.set(key, group);
    }
    const visible = new Set(groups.keys());
    for (const [id, marker] of markers.current)
      if (!visible.has(id)) {
        marker.remove();
        markers.current.delete(id);
      }
    for (const [id, group] of groups) {
      const v = group[0];
      const clustered = group.length > 1;
      const lat = group.reduce((sum, v) => sum + v.lat, 0) / group.length;
      const lon = group.reduce((sum, v) => sum + v.lon, 0) / group.length;
      const element = document.createElement("span");
      element.className = `${clustered ? "cluster-map-label" : "bus-map-label"}${group.some((v) => v.atencao) ? " attention" : ""}`;
      element.textContent = clustered
        ? String(group.length)
        : (v.servico ?? "Bus");
      const icon = L.divIcon({
        className: "bus-marker",
        html: element,
        iconSize: clustered ? [32, 32] : [42, 27],
        iconAnchor: clustered ? [16, 16] : [21, 14],
      });
      let marker = markers.current.get(id);
      if (!marker) {
        marker = L.marker([lat, lon], {
          icon,
          title: clustered
            ? `${group.length} ônibus próximos`
            : `Linha ${v.servico}, veículo ${v.id}`,
          keyboard: true,
        }).addTo(map.current);
        markers.current.set(id, marker);
      } else {
        marker.setLatLng([lat, lon]);
        marker.setIcon(icon);
      }
      const content = document.createElement("div");
      content.className = "vehicle-popup";
      const title = document.createElement("strong");
      title.textContent = clustered
        ? `${group.length} ônibus próximos`
        : `Linha ${v.servico ?? "—"} · ${v.id}`;
      const destination = document.createElement("span");
      destination.textContent = clustered
        ? `Linhas ${[...new Set(group.map((v) => v.servico))].join(", ")}`
        : v.destino;
      const time = document.createElement("small");
      time.textContent = clustered
        ? "Aproxime o mapa para ver cada veículo."
        : `Posição registrada às ${hora(v.instante)}`;
      const button = document.createElement("button");
      button.textContent = clustered ? "Aproximar ônibus" : "Ver esta linha";
      button.onclick = () => {
        if (clustered)
          map.current?.fitBounds(
            L.latLngBounds(group.map((v) => [v.lat, v.lon])),
            { padding: [45, 45], maxZoom: Math.min(16, zoom + 2) },
          );
        else onLineRef.current(v.servico ?? "");
        map.current?.closePopup();
      };
      content.append(title, destination, time, button);
      if (marker.getPopup()) marker.setPopupContent(content);
      else marker.bindPopup(content);
    }
    if (!initialized.current && vehicles.length) {
      map.current.fitBounds(
        L.latLngBounds(vehicles.map((v) => [v.lat, v.lon])),
        { padding: [45, 45], maxZoom: 12, animate: false },
      );
      initialized.current = true;
    }
  }, [vehicles, ready, zoom]);
  useEffect(() => {
    if (!ready || !routes.current || !map.current || !shapes) return;
    routes.current.clearLayers();
    const selected = shapes.filter((s) => !line || s.linha === line);
    for (const shape of selected)
      L.polyline(
        shape.pontos.map((p) => [p.lat, p.lon]),
        {
          color: line ? "#3574cd" : "#647e9d",
          weight: line ? 3.5 : 2,
          opacity: line ? 0.75 : 0.32,
          interactive: false,
        },
      ).addTo(routes.current);
    if (line && selected.length)
      map.current.fitBounds(
        L.latLngBounds(
          selected.flatMap((s) =>
            s.pontos.map((p) => [p.lat, p.lon] as [number, number]),
          ),
        ),
        { padding: [45, 45], maxZoom: 13 },
      );
  }, [line, shapes, ready]);
  useEffect(() => {
    if (!map.current || !ready) return;
    selectedStop.current?.remove();
    if (stopId && stopLat !== undefined && stopLon !== undefined) {
      const text = document.createElement("span");
      text.textContent = stopName ?? "Ponto observado";
      selectedStop.current = L.circleMarker([stopLat, stopLon], {
        radius: 9,
        color: "#fff",
        weight: 3,
        fillColor: "#173a63",
        fillOpacity: 1,
      })
        .bindTooltip(text)
        .addTo(map.current);
      map.current.setView([stopLat, stopLon], 14);
    }
  }, [stopId, stopLat, stopLon, stopName, ready]);
  function recenter() {
    if (vehicles.length)
      map.current?.fitBounds(
        L.latLngBounds(vehicles.map((v) => [v.lat, v.lon])),
        { padding: [45, 45], maxZoom: 13 },
      );
  }
  return (
    <div className="map-canvas-wrap">
      <div
        className="map-canvas"
        ref={container}
        role="region"
        aria-label="Mapa dos ônibus no Rio de Janeiro"
      />
      <button
        className="map-recenter"
        aria-label="Centralizar ônibus no mapa"
        title="Centralizar ônibus"
        onClick={recenter}
      >
        <Icon name="target" />
      </button>
      {(tileError || routeError) && (
        <div className="map-warning" role="status">
          {tileError
            ? "Fundo do mapa indisponível. Posições e trajetos continuam visíveis."
            : "Não foi possível carregar os trajetos."}
        </div>
      )}
      <div className="map-legend">
        <span>
          <i />
          Última posição
        </span>
        <span>
          <i className="attention" />
          Com ocorrência
        </span>
      </div>
      {!vehicles.length && ready && (
        <div className="map-empty">
          Nenhum ônibus com posição recente neste filtro.
        </div>
      )}
    </div>
  );
}
