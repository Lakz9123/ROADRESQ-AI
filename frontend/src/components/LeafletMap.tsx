import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { Ambulance, Hospital, Incident, MapRoute } from '../types';
import { AMBULANCE_STATUS_META, PRIORITY_META, STATUS_META, TIER_LABELS } from '../utils';

interface LeafletMapProps {
  center?: [number, number];
  zoom?: number;
  heightClass?: string;
  incidents?: Incident[];
  ambulances?: Ambulance[];
  hospitals?: Hospital[];
  routes?: MapRoute[];
  showIncidents?: boolean;
  showAmbulances?: boolean;
  showHospitals?: boolean;
  showRoutes?: boolean;
  selectedIncidentId?: number | null;
  onSelectIncident?: (incident: Incident) => void;
  pickerMode?: boolean;
  pickedCoords?: { lat: number; lng: number } | null;
  onPickCoords?: (lat: number, lng: number) => void;
}

export const LeafletMap: React.FC<LeafletMapProps> = ({
  center = [12.996, 80.232],
  zoom = 12,
  heightClass = 'h-[420px]',
  incidents = [],
  ambulances = [],
  hospitals = [],
  routes = [],
  showIncidents = true,
  showAmbulances = true,
  showHospitals = true,
  showRoutes = true,
  selectedIncidentId = null,
  onSelectIncident,
  pickerMode = false,
  pickedCoords = null,
  onPickCoords,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const pickerCallbackRef = useRef(onPickCoords);
  const selectIncidentRef = useRef(onSelectIncident);

  pickerCallbackRef.current = onPickCoords;
  selectIncidentRef.current = onSelectIncident;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: true,
      scrollWheelZoom: !pickerMode ? true : true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    if (pickerMode) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        if (pickerCallbackRef.current) {
          pickerCallbackRef.current(
            Number(e.latlng.lat.toFixed(5)),
            Number(e.latlng.lng.toFixed(5))
          );
        }
      });
    }

    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Re-center when picker coords change externally (e.g., preset click)
  useEffect(() => {
    if (pickerMode && mapRef.current && pickedCoords) {
      mapRef.current.panTo([pickedCoords.lat, pickedCoords.lng], { animate: true });
    }
  }, [pickerMode, pickedCoords?.lat, pickedCoords?.lng]);

  // Render overlays dynamically
  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (pickerMode) {
      if (pickedCoords) {
        const icon = L.divIcon({
          className: 'custom-picker-icon',
          html: `<div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
            <span class="marker-pulse-ring"></span>
            <div style="width:18px;height:18px;border-radius:999px;background:#DC2626;border:3px solid #FFFFFF;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>
          </div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        });
        L.marker([pickedCoords.lat, pickedCoords.lng], { icon })
          .bindPopup(
            `<div style="font-size:12px;"><strong>Selected Incident Pin</strong><br/><span style="font-family:monospace;color:#475569;">${pickedCoords.lat.toFixed(
              5
            )}, ${pickedCoords.lng.toFixed(5)}</span></div>`
          )
          .addTo(group);
      }
      return;
    }

    // Active dispatch / transport route polylines
    if (showRoutes) {
      routes.forEach((route) => {
        const isAmb = route.kind === 'AMBULANCE_DISPATCH';
        const isFocused = selectedIncidentId === route.incident_id;
        L.polyline(route.positions, {
          color: isAmb ? '#2563EB' : '#059669',
          weight: isFocused ? 4 : 2.5,
          opacity: isFocused ? 0.95 : 0.65,
          dashArray: isAmb ? '7, 6' : '4, 7',
        })
          .bindTooltip(
            `${isAmb ? 'Sim Dispatch' : 'Sim Transport'}: ${route.unit_code} ↔ ${route.incident_code}${
              route.eta_min ? ` (~${route.eta_min} min)` : ''
            }`,
            { sticky: true }
          )
          .addTo(group);
      });
    }

    // Hospital markers
    if (showHospitals) {
      hospitals.forEach((h) => {
        const icon = L.divIcon({
          className: 'custom-hosp-icon',
          html: `<div style="width:28px;height:28px;border-radius:8px;background:#0F1D36;border:2px solid #FFFFFF;box-shadow:0 3px 10px rgba(15,23,42,0.35);display:flex;align-items:center;justify-content:center;color:#FFFFFF;font-weight:800;font-size:14px;">H</div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        });
        L.marker([h.latitude, h.longitude], { icon })
          .bindPopup(
            `<div style="min-width:210px;font-size:12px;line-height:1.45;">
              <div style="font-size:10px;font-weight:700;color:#64748B;letter-spacing:0.04em;">SIMULATED HOSPITAL · ${h.code}</div>
              <div style="font-weight:700;color:#0F172A;margin-top:2px;">${h.name}</div>
              <div style="color:#475569;margin-top:2px;">${TIER_LABELS[h.tier]}</div>
              <div style="margin-top:6px;padding-top:6px;border-top:1px solid #E2E8F0;display:grid;grid-template-columns:1fr 1fr;gap:4px;">
                <div><span style="color:#64748B;">Beds:</span> <strong>${h.available_beds}/${h.total_beds}</strong></div>
                <div><span style="color:#64748B;">ICU:</span> <strong>${h.icu_available}/${h.icu_total}</strong></div>
                <div><span style="color:#64748B;">ER Bays:</span> <strong>${h.er_bays_available}/${h.er_bays_total}</strong></div>
                <div><span style="color:#64748B;">Blood:</span> <strong>${h.blood_bank_status}</strong></div>
              </div>
              <div style="margin-top:6px;font-size:10px;color:#92400E;background:#FFFBEB;padding:3px 6px;border-radius:5px;">Simulated capacity only</div>
            </div>`
          )
          .addTo(group);
      });
    }

    // Ambulance markers
    if (showAmbulances) {
      ambulances.forEach((a) => {
        const meta = AMBULANCE_STATUS_META[a.status];
        const icon = L.divIcon({
          className: 'custom-amb-icon',
          html: `<div style="width:26px;height:26px;border-radius:999px;background:${meta.color};border:2.5px solid #FFFFFF;box-shadow:0 3px 8px rgba(15,23,42,0.3);display:flex;align-items:center;justify-content:center;color:#FFFFFF;font-size:10px;font-weight:800;">${
            a.unit_type === 'RESCUE' ? 'R' : a.unit_type === 'ALS' ? 'A+' : 'B'
          }</div>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        });
        L.marker([a.current_lat, a.current_lng], { icon })
          .bindPopup(
            `<div style="min-width:195px;font-size:12px;line-height:1.45;">
              <div style="font-size:10px;font-weight:700;color:#64748B;">SIMULATED AMBULANCE · ${a.code}</div>
              <div style="font-weight:700;color:#0F172A;margin-top:2px;">${a.callsign}</div>
              <div style="margin-top:4px;display:flex;gap:6px;align-items:center;">
                <span style="background:${meta.color};color:#fff;padding:1px 6px;border-radius:999px;font-size:10px;font-weight:600;">${meta.label}</span>
                <span style="font-weight:600;color:#334155;">${a.unit_type}</span>
              </div>
              <div style="margin-top:5px;color:#475569;">Base: ${a.base_station}</div>
              <div style="color:#475569;">Lead: ${a.crew_lead}</div>
              ${
                a.active_incident_code
                  ? `<div style="margin-top:4px;font-family:monospace;font-size:11px;color:#1D4ED8;">Assigned: ${a.active_incident_code}</div>`
                  : ''
              }
            </div>`
          )
          .addTo(group);
      });
    }

    // Incident markers
    if (showIncidents) {
      incidents.forEach((inc) => {
        const pMeta = PRIORITY_META[inc.priority_level || 'UNASSESSED'];
        const sMeta = STATUS_META[inc.status];
        const isCritical = inc.priority_level === 'P1_CRITICAL' && inc.status !== 'CLOSED';
        const isSelected = selectedIncidentId === inc.id;
        const size = isSelected ? 34 : 26;

        const icon = L.divIcon({
          className: 'custom-inc-icon',
          html: `<div style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;">
            ${isCritical ? '<span class="marker-pulse-ring"></span>' : ''}
            <div style="width:${size - 6}px;height:${
            size - 6
          }px;border-radius:999px;background:${pMeta.color};border:${
            isSelected ? '3.5px solid #0F172A' : '2.5px solid #FFFFFF'
          };box-shadow:0 3px 10px rgba(15,23,42,0.35);display:flex;align-items:center;justify-content:center;color:#FFFFFF;font-size:11px;font-weight:800;">!</div>
          </div>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });

        const marker = L.marker([inc.latitude, inc.longitude], { icon }).bindPopup(
          `<div style="min-width:215px;font-size:12px;line-height:1.45;">
            <div style="font-size:10px;font-weight:700;color:#64748B;">${inc.code} · ${sMeta.label.toUpperCase()}</div>
            <div style="font-weight:700;color:#0F172A;margin-top:2px;">${inc.title}</div>
            <div style="color:#475569;margin-top:2px;">${inc.location_name}</div>
            <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap;">
              <span style="background:${pMeta.color};color:#fff;padding:1px 7px;border-radius:999px;font-size:10px;font-weight:600;">${pMeta.short}${
                inc.priority_score !== null ? ` (${inc.priority_score})` : ''
              }</span>
              <span style="background:#F1F5F9;color:#334155;padding:1px 7px;border-radius:999px;font-size:10px;font-weight:600;">${inc.injured_count} injured</span>
            </div>
            ${
              inc.assigned_ambulance
                ? `<div style="margin-top:5px;color:#1D4ED8;font-size:11px;"><strong>Amb:</strong> ${inc.assigned_ambulance.code} (~${inc.response_eta_min}m)</div>`
                : ''
            }
            ${
              inc.suggested_hospital
                ? `<div style="color:#047857;font-size:11px;"><strong>Hosp:</strong> ${inc.suggested_hospital.code} (${inc.hospital_distance_km} km)</div>`
                : ''
            }
          </div>`
        );

        marker.on('click', () => {
          if (selectIncidentRef.current) {
            selectIncidentRef.current(inc);
          }
        });

        marker.addTo(group);
      });
    }
  }, [
    incidents,
    ambulances,
    hospitals,
    routes,
    showIncidents,
    showAmbulances,
    showHospitals,
    showRoutes,
    selectedIncidentId,
    pickerMode,
    pickedCoords?.lat,
    pickedCoords?.lng,
  ]);

  return (
    <div
      ref={containerRef}
      className={`w-full rounded-xl border border-slate-200 overflow-hidden bg-slate-100 ${heightClass}`}
    />
  );
};
