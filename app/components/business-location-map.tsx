"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

type Props = {
  name: string;
  address?: string;
  city: string;
  lat: number;
  lng: number;
};

function pinIcon() {
  return L.divIcon({
    className: "sij-map-pin",
    html: '<span class="sij-map-pin-mark" aria-hidden="true"></span>',
    iconSize: [28, 36],
    iconAnchor: [14, 34],
    popupAnchor: [0, -28],
  });
}

export default function BusinessLocationMap({ name, address, city, lat, lng }: Props) {
  const mapNodeRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    const el = mapNodeRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      zoomControl: true,
      scrollWheelZoom: false,
      dragging: true,
    }).setView([lat, lng], 16);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    const popup = [name, address, city].filter(Boolean).join("<br/>");
    L.marker([lat, lng], { icon: pinIcon(), interactive: true })
      .addTo(map)
      .bindPopup(popup)
      .openPopup();

    mapRef.current = map;
    const invalidate = window.setTimeout(() => map.invalidateSize(), 80);

    return () => {
      window.clearTimeout(invalidate);
      map.remove();
      mapRef.current = null;
    };
  }, [name, address, city, lat, lng]);

  return (
    <div className="location-map-frame shop-location-map-frame" aria-label={`${name} location map`}>
      <div ref={mapNodeRef} className="location-map shop-location-map" />
    </div>
  );
}
