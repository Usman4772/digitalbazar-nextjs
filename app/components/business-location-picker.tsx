"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { getCityCenter } from "../lib/city-coordinates";
import { reverseGeocode, searchLocations, type GeocodeItem } from "../lib/geocode";
import { Spinner } from "./spinner";

type Props = {
  city?: string;
  address: string;
  lat: number | null;
  lng: number | null;
  onAddressChange: (address: string) => void;
  onLocationChange: (coords: { lat: number; lng: number } | null) => void;
  /** Copy overrides so the picker can be reused for customer delivery pins. */
  heading?: string;
  hint?: string;
  emptyPinHint?: string;
  /** Hide the built-in address field when the parent renders its own. */
  showAddressField?: boolean;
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

function geolocationMessage(error: GeolocationPositionError | Error) {
  if ("code" in error) {
    if (error.code === error.PERMISSION_DENIED) {
      return "Location permission was denied. You can search or tap the map instead.";
    }
    if (error.code === error.POSITION_UNAVAILABLE) {
      return "We couldn't find your location. Search or tap the map instead.";
    }
    if (error.code === error.TIMEOUT) {
      return "Finding your location took too long. Search or tap the map instead.";
    }
  }
  return "We couldn't use your current location. Search or tap the map instead.";
}

export default function BusinessLocationPicker({
  city,
  address,
  lat,
  lng,
  onAddressChange,
  onLocationChange,
  heading = "Business location",
  hint = "Search, use your location, or tap the map to drop a pin. Customers will see this on your public page.",
  emptyPinHint = "No pin yet — optional, but it helps customers find you.",
  showAddressField = true,
}: Props) {
  const mapNodeRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const addressTouchedRef = useRef(false);
  const onAddressChangeRef = useRef(onAddressChange);
  const onLocationChangeRef = useRef(onLocationChange);
  const addressRef = useRef(address);
  const searchWrapRef = useRef<HTMLDivElement>(null);
  const searchTimerRef = useRef<number | null>(null);

  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<GeocodeItem[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [lookupError, setLookupError] = useState("");

  useEffect(() => {
    onAddressChangeRef.current = onAddressChange;
    onLocationChangeRef.current = onLocationChange;
    addressRef.current = address;
  }, [onAddressChange, onLocationChange, address]);

  const applyCoords = async (
    nextLat: number,
    nextLng: number,
    nextAddress?: string,
    source: "search" | "map" | "geo" = "map",
  ) => {
    setLookupError("");
    onLocationChangeRef.current({ lat: nextLat, lng: nextLng });
    if (nextAddress) {
      onAddressChangeRef.current(nextAddress);
      if (source === "search") addressTouchedRef.current = false;
      return;
    }
    if (addressTouchedRef.current && addressRef.current.trim()) return;
    try {
      const item = await reverseGeocode(nextLat, nextLng);
      if (item?.address && !addressTouchedRef.current) {
        onAddressChangeRef.current(item.address);
      }
    } catch {
      setLookupError(
        "Pin dropped, but we couldn't fill the address automatically. You can type it below.",
      );
    }
  };

  useEffect(() => {
    const el = mapNodeRef.current;
    if (!el || mapRef.current) return;

    const start = getCityCenter(city);
    const map = L.map(el, { zoomControl: true, scrollWheelZoom: true }).setView(
      [start.lat, start.lng],
      start.zoom,
    );
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    map.on("click", (event: L.LeafletMouseEvent) => {
      void applyCoords(event.latlng.lat, event.latlng.lng, undefined, "map");
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // City is applied in a separate effect so the map is only created once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (lat != null && lng != null) {
      if (!markerRef.current) {
        const marker = L.marker([lat, lng], {
          icon: pinIcon(),
          draggable: true,
          autoPan: true,
        }).addTo(map);
        marker.on("dragend", () => {
          const pos = marker.getLatLng();
          void applyCoords(pos.lat, pos.lng, undefined, "map");
        });
        markerRef.current = marker;
      } else {
        markerRef.current.setLatLng([lat, lng]);
      }
      const currentZoom = map.getZoom();
      map.flyTo([lat, lng], Math.max(currentZoom, 16), { duration: 0.6 });
      return;
    }

    if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
  }, [lat, lng]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || (lat != null && lng != null) || !city) return;
    const center = getCityCenter(city);
    map.flyTo([center.lat, center.lng], center.zoom, { duration: 0.7 });
  }, [city, lat, lng]);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!searchWrapRef.current?.contains(event.target as Node)) {
        setSearchOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  useEffect(() => {
    return () => {
      if (searchTimerRef.current) window.clearTimeout(searchTimerRef.current);
    };
  }, []);

  function scheduleSearch(value: string) {
    if (searchTimerRef.current) window.clearTimeout(searchTimerRef.current);
    const q = value.trim();
    if (q.length < 3) {
      setSuggestions([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    searchTimerRef.current = window.setTimeout(() => {
      searchLocations(q)
        .then((items) => {
          setSuggestions(items);
          setSearchOpen(true);
          if (!items.length) {
            setLookupError("No matching places found. Try another search or tap the map.");
          } else {
            setLookupError("");
          }
        })
        .catch(() => {
          setSuggestions([]);
          setLookupError("Location search is temporarily unavailable. Tap the map instead.");
        })
        .finally(() => setSearching(false));
    }, 400);
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setLookupError("This browser doesn't support location. Search or tap the map instead.");
      return;
    }
    setLocating(true);
    setLookupError("");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        void applyCoords(
          position.coords.latitude,
          position.coords.longitude,
          undefined,
          "geo",
        );
      },
      (error) => {
        setLocating(false);
        setLookupError(geolocationMessage(error));
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  function selectSuggestion(item: GeocodeItem) {
    setQuery(item.displayName);
    setSuggestions([]);
    setSearchOpen(false);
    addressTouchedRef.current = false;
    void applyCoords(item.lat, item.lng, item.address, "search");
  }

  function clearLocation() {
    addressTouchedRef.current = false;
    onLocationChange(null);
    onAddressChange("");
    setQuery("");
    setSuggestions([]);
    setLookupError("");
    const center = getCityCenter(city);
    mapRef.current?.flyTo([center.lat, center.lng], center.zoom, { duration: 0.6 });
  }

  return (
    <div className="location-picker">
      <div className="location-picker-heading">
        <span className="city-label">{heading}</span>
        <small className="field-hint">{hint}</small>
      </div>

      <div className="location-picker-toolbar">
        <div className="location-search" ref={searchWrapRef}>
          <input
            type="search"
            value={query}
            placeholder="Search an area, market, or landmark"
            autoComplete="off"
            aria-label={`Search ${heading.toLowerCase()}`}
            aria-controls="location-suggestions"
            onChange={(event) => {
              const value = event.target.value;
              setQuery(value);
              setSearchOpen(true);
              scheduleSearch(value);
            }}
            onFocus={() => {
              if (suggestions.length) setSearchOpen(true);
            }}
          />
          {searching ? <small className="field-hint"><Spinner size="sm" /> Searching…</small> : null}
          {searchOpen && suggestions.length > 0 ? (
            <ul id="location-suggestions" className="location-suggestions" role="listbox">
              {suggestions.map((item) => (
                <li key={`${item.lat},${item.lng},${item.displayName}`}>
                  <button
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => selectSuggestion(item)}
                  >
                    {item.displayName}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <button
          type="button"
          className="ghost-button location-my-location"
          onClick={useMyLocation}
          disabled={locating}
        >
          {locating ? "Finding you…" : "Use my location"}
        </button>
      </div>

      <div className="location-map-frame" aria-label={`${heading} map`}>
        <div ref={mapNodeRef} className="location-map" />
      </div>

      {showAddressField ? (
      <label>
        Street / area address
        <input
          type="text"
          name="address"
          placeholder="Shop number, plaza, or market name"
          value={address}
          maxLength={400}
          onChange={(event) => {
            addressTouchedRef.current = true;
            onAddressChange(event.target.value);
          }}
        />
        <small className="field-hint">
          You can refine the address after dropping a pin.
        </small>
      </label>
      ) : null}

      {lat != null && lng != null ? (
        <div className="location-pill" role="status">
          <span>
            Pin dropped · {lat.toFixed(5)}, {lng.toFixed(5)}
          </span>
          <button type="button" onClick={clearLocation}>
            Clear
          </button>
        </div>
      ) : (
        <p className="field-hint">{emptyPinHint}</p>
      )}

      {lookupError ? (
        <p className="field-hint field-error" role="alert">
          {lookupError}
        </p>
      ) : null}
    </div>
  );
}
