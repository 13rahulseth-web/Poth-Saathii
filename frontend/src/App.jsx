import { useEffect, useState } from "react";
import axios from "axios";
import { MapContainer, TileLayer, Polyline, CircleMarker, Popup } from "react-leaflet";
import { API_BASE_URL } from "./apiConfig";

const KOLKATA_STOPS = [
  "Tollygunge Metro",
  "Rashbehari Crossing",
  "Gariahat",
  "Ruby Hospital",
  "Science City",
  "Ultadanga",
  "Exide Crossing",
];

function computeMultiHopPlan(fromStop, toStop) {
  if (fromStop === toStop) return { error: "Start and destination cannot be the same." };
  const southStops = ["Tollygunge Metro", "Rashbehari Crossing", "Exide Crossing"];
  const bypassStops = ["Gariahat", "Ruby Hospital", "Science City", "Ultadanga"];

  if (southStops.includes(fromStop) && southStops.includes(toStop)) {
    return {
      total_fare: "₹12",
      total_time: "14 mins",
      hops: [{ route: "Tollygunge ↔ Exide Shared Auto", from: fromStop, to: toStop, fare: "₹12", wait: "3 mins" }],
    };
  }
  if (bypassStops.includes(fromStop) && bypassStops.includes(toStop)) {
    return {
      total_fare: "₹15",
      total_time: "22 mins",
      hops: [{ route: "Gariahat ↔ Ultadanga Auto", from: fromStop, to: toStop, fare: "₹15", wait: "8 mins" }],
    };
  }
  return {
    total_fare: "₹25",
    total_time: "32 mins",
    cut_point: "Rashbehari → Gariahat Connector (2 min walk)",
    hops: [
      { route: "Leg 1: Tollygunge ↔ Rashbehari Auto", from: fromStop, to: "Rashbehari Crossing", fare: "₹10", wait: "3 mins" },
      { route: "Leg 2: Gariahat ↔ Ultadanga Auto", from: "Gariahat", to: toStop, fare: "₹15", wait: "7 mins" },
    ],
  };
}

export default function App() {
  const [mode, setMode] = useState("auto");
  const [autoRoutes, setAutoRoutes] = useState([]);
  const [floodAlerts, setFloodAlerts] = useState([]);
  const [pumpingStations, setPumpingStations] = useState([]);
  const [vehicle, setVehicle] = useState("bike");
  const [navResult, setNavResult] = useState(null);

  const [fromStop, setFromStop] = useState("Tollygunge Metro");
  const [toStop, setToStop] = useState("Ultadanga");
  const [journeyPlan, setJourneyPlan] = useState(null);

  const [reportLoc, setReportLoc] = useState("");
  const [reportDetail, setReportDetail] = useState("");
  const [reportFile, setReportFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchState = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/api/state`);
      setAutoRoutes(res.data.auto_routes || []);
      setFloodAlerts(res.data.flood_alerts || []);
      setPumpingStations(res.data.pumping_stations || []);
    } catch (err) {
      console.error("Backend sync error:", err);
    }
  };

  const fetchDryRoute = async (selectedVehicle = vehicle) => {
    try {
      const res = await axios.post(`${API_BASE_URL}/api/navigate`, {
        vehicle_type: selectedVehicle,
        avoid_flood: true,
      });
      setNavResult(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchState();
    fetchDryRoute("bike");
  }, []);

  const handlePlanJourney = async () => {
    try {
      const res = await axios.post(`${API_BASE_URL}/api/plan-auto`, {
        from_stop: fromStop,
        to_stop: toStop,
      });
      setJourneyPlan(res.data);
    } catch {
      setJourneyPlan(computeMultiHopPlan(fromStop, toStop));
    }
  };

  const handleReport = async (e) => {
    e.preventDefault();
    if (!reportLoc || !reportDetail) return;
    setSubmitting(true);
    try {
      if (mode === "flood") {
        const formData = new FormData();
        formData.append("location", reportLoc);
        formData.append("detail", reportDetail);
        formData.append("lat", lat);
        formData.append("lng", lng);
        if (reportFile) formData.append("file", reportFile);
        await axios.post(`${API_BASE_URL}/api/verify-flood-photo`, formData);
      } else {
        await axios.post(`${API_BASE_URL}/api/report`, {
          report_type: "seat_update",
          location: reportLoc,
          detail: reportDetail,
        });
      }
      setReportLoc("");
      setReportDetail("");
      setReportFile(null);
      await fetchState();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: "flex", height: "100vh", fontFamily: "system-ui, sans-serif", background: "#090d16", color: "#f8fafc" }}>
      {/* Left Control Panel */}
      <div style={{ width: "415px", padding: "20px", overflowY: "auto", background: "#111827", borderRight: "1px solid #3f1d2e" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ margin: 0, color: "#f43f5e", letterSpacing: "-0.5px" }}>Poth-Saathii</h2>
          <span style={{ fontSize: "11px", background: "#881337", padding: "3px 8px", borderRadius: "12px", color: "#ffe4e6" }}>
            KOLKATA LIVE
          </span>
        </div>
        <p style={{ margin: "4px 0 16px 0", fontSize: "12px", color: "#94a3b8" }}>
          Para Paratransit Mesh & Monsoon Dry-Route Intelligence
        </p>

        {/* Mode Switcher */}
        <div style={{ display: "flex", gap: "8px", marginBottom: "18px" }}>
          <button
            onClick={() => setMode("auto")}
            style={{
              flex: 1, padding: "10px", borderRadius: "8px", border: "none", cursor: "pointer", fontWeight: "600",
              background: mode === "auto" ? "#9f1239" : "#1f2937", color: "#fff"
            }}
          >
            🛺 Auto Mesh
          </button>
          <button
            onClick={() => setMode("flood")}
            style={{
              flex: 1, padding: "10px", borderRadius: "8px", border: "none", cursor: "pointer", fontWeight: "600",
              background: mode === "flood" ? "#9f1239" : "#1f2937", color: "#fff"
            }}
          >
            🌧️ Flood Router
          </button>
        </div>

        {mode === "auto" ? (
          <div>
            {/* Multi-Hop Planner */}
            <div style={{ background: "#1f2937", padding: "12px", borderRadius: "10px", marginBottom: "16px", border: "1px solid #4c0519" }}>
              <div style={{ fontSize: "12px", fontWeight: "bold", color: "#fda4af", marginBottom: "8px" }}>
                MULTI-HOP AUTO & FARE SPLIT PLANNER
              </div>
              <div style={{ display: "flex", gap: "6px", marginBottom: "8px" }}>
                <select
                  value={fromStop}
                  onChange={(e) => setFromStop(e.target.value)}
                  style={{ flex: 1, padding: "7px", borderRadius: "6px", background: "#0f172a", color: "#fff", border: "1px solid #334155", fontSize: "12px" }}
                >
                  {KOLKATA_STOPS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <select
                  value={toStop}
                  onChange={(e) => setToStop(e.target.value)}
                  style={{ flex: 1, padding: "7px", borderRadius: "6px", background: "#0f172a", color: "#fff", border: "1px solid #334155", fontSize: "12px" }}
                >
                  {KOLKATA_STOPS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <button
                onClick={handlePlanJourney}
                style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "none", background: "#be123c", color: "#fff", fontWeight: "600", cursor: "pointer", fontSize: "12px" }}
              >
                Calculate Auto Chain & Cut-Points
              </button>

              {journeyPlan && (
                <div style={{ marginTop: "10px", padding: "10px", background: "#0f172a", borderRadius: "8px", fontSize: "12px" }}>
                  {journeyPlan.error ? (
                    <div style={{ color: "#f87171" }}>{journeyPlan.error}</div>
                  ) : (
                    <>
                      <div style={{ display: "flex", justifyContent: "space-between", fontWeight: "bold", color: "#4ade80", marginBottom: "6px" }}>
                        <span>Total Fare: {journeyPlan.total_fare}</span>
                        <span>⏱️ {journeyPlan.total_time}</span>
                      </div>
                      {journeyPlan.hops.map((h, idx) => (
                        <div key={idx} style={{ padding: "6px 0", borderTop: "1px solid #1e293b" }}>
                          <div style={{ fontWeight: "600", color: "#f8fafc" }}>{h.route}</div>
                          <div style={{ color: "#94a3b8" }}>{h.from} → {h.to} • <strong>{h.fare}</strong> (Wait: {h.wait})</div>
                        </div>
                      ))}
                      {journeyPlan.cut_point && (
                        <div style={{ marginTop: "6px", color: "#fbbf24", fontSize: "11px" }}>
                          🔄 Transfer: {journeyPlan.cut_point}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            <h4 style={{ margin: "0 0 10px 0", fontSize: "13px", color: "#cbd5e1" }}>Active Corridor Pulse</h4>
            {autoRoutes.map((r) => (
              <div key={r.id} style={{ background: "#1f2937", padding: "12px", borderRadius: "8px", marginBottom: "10px", borderLeft: "4px solid #e11d48" }}>
                <div style={{ fontWeight: "bold", fontSize: "13px" }}>{r.name}</div>
                <div style={{ fontSize: "12px", color: "#cbd5e1", marginTop: "4px" }}>💰 {r.fare}</div>
                <div style={{ fontSize: "12px", color: "#38bdf8", marginTop: "2px" }}>👥 Stand Queue: {r.stand_queue}</div>
                <div style={{ fontSize: "12px", color: "#4ade80", marginTop: "2px" }}>⚡ {r.status} ({r.seats_available} seats)</div>
              </div>
            ))}
          </div>
        ) : (
          <div>
            <h4 style={{ margin: "0 0 8px 0", fontSize: "13px" }}>Select Vehicle Clearance</h4>
            <div style={{ display: "flex", gap: "6px", marginBottom: "14px" }}>
              {["bike", "hatchback", "suv"].map((v) => (
                <button
                  key={v}
                  onClick={() => { setVehicle(v); fetchDryRoute(v); }}
                  style={{
                    flex: 1, padding: "8px", borderRadius: "6px", border: "1px solid #4c0519", cursor: "pointer",
                    background: vehicle === v ? "#be123c" : "#1f2937", color: "#fff", textTransform: "uppercase", fontSize: "12px", fontWeight: "600"
                  }}
                >
                  {v}
                </button>
              ))}
            </div>

            {navResult && (
              <div style={{ background: "#1f2937", padding: "12px", borderRadius: "8px", marginBottom: "14px", borderLeft: `4px solid ${navResult.color}` }}>
                <div style={{ fontWeight: "bold", fontSize: "13px", color: navResult.color }}>{navResult.route_type}</div>
                <div style={{ fontSize: "13px", marginTop: "4px" }}>⏱️ ETA: {navResult.eta}</div>
                <div style={{ fontSize: "12px", color: "#cbd5e1", marginTop: "4px" }}>{navResult.warning}</div>
              </div>
            )}

            <h4 style={{ margin: "0 0 8px 0", fontSize: "13px" }}>Active Waterlogging Hotspots</h4>
            {floodAlerts.map((f) => (
              <div key={f.id} style={{ background: "#1f2937", padding: "10px", borderRadius: "8px", marginBottom: "8px", fontSize: "12px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong>🚨 {f.location}</strong>
                  <span style={{ fontSize: "10px", background: "#065f46", color: "#a7f3d0", padding: "2px 6px", borderRadius: "4px" }}>
                    VERIFIED
                  </span>
                </div>
                <div style={{ color: "#fda4af", marginTop: "3px" }}>{f.depth}</div>
                {f.ai_tag && <div style={{ color: "#94a3b8", fontSize: "11px", marginTop: "2px" }}>{f.ai_tag}</div>}
              </div>
            ))}
          </div>
        )}

        {/* Quick Crowdsourced Report Form */}
        <form onSubmit={handleReport} style={{ marginTop: "18px", paddingTop: "14px", borderTop: "1px solid #334155" }}>
          <h4 style={{ margin: "0 0 8px 0", fontSize: "13px" }}>
            {mode === "flood" ? "+ Report Waterlogging (Photo evidence)" : "+ Update Stand Queue / Cut-Point"}
          </h4>
          <input
            placeholder={mode === "flood" ? "Street / Crossing name" : "Stand name (e.g., Gariahat)"}
            value={reportLoc}
            onChange={(e) => setReportLoc(e.target.value)}
            style={{ width: "100%", padding: "8px", marginBottom: "8px", borderRadius: "6px", border: "1px solid #334155", background: "#0f172a", color: "#fff", boxSizing: "border-box" }}
          />
          <input
            placeholder={mode === "flood" ? "Water depth (e.g., Knee-deep)" : "Queue / Seats (e.g., 10 min wait)"}
            value={reportDetail}
            onChange={(e) => setReportDetail(e.target.value)}
            style={{ width: "100%", padding: "8px", marginBottom: "8px", borderRadius: "6px", border: "1px solid #334155", background: "#0f172a", color: "#fff", boxSizing: "border-box" }}
          />
          {mode === "flood" && (
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setReportFile(e.target.files?.[0] || null)}
              style={{ width: "100%", marginBottom: "8px", fontSize: "12px", color: "#cbd5e1" }}
            />
          )}
          <button
            type="submit"
            disabled={submitting}
            style={{ width: "100%", padding: "9px", borderRadius: "6px", border: "none", background: "#e11d48", color: "#fff", fontWeight: "bold", cursor: "pointer" }}
          >
            {submitting ? "Verifying with AI..." : "Push Live Update"}
          </button>
        </form>
      </div>

      {/* Right Interactive Kolkata Map */}
      <div style={{ flex: 1 }}>
        <MapContainer center={[22.555, 88.365]} zoom={13} style={{ height: "100%", width: "100%" }}>
          <TileLayer
            attribution='&copy; OpenStreetMap contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {mode === "auto" &&
            autoRoutes.map((r) => (
              <Polyline key={r.id} positions={r.path} color="#e11d48" weight={5} />
            ))}

          {mode === "auto" &&
            autoRoutes.map((r) => (
              <CircleMarker key={`${r.id}-start`} center={r.path[0]} radius={7} color="#fb7185" fillColor="#881337" fillOpacity={0.9}>
                <Popup>
                  <strong>{r.name}</strong>
                  <br />
                  {r.fare} • Queue: {r.stand_queue}
                </Popup>
              </CircleMarker>
            ))}

          {mode === "flood" && navResult && (
            <Polyline positions={navResult.coordinates} color={navResult.color} weight={6} />
          )}

          {/* KMC Pumping Stations (Blue Pins in Flood Mode) */}
          {mode === "flood" &&
            pumpingStations.map((ps, i) => (
              <CircleMarker key={`ps-${i}`} center={[ps.lat, ps.lng]} radius={8} color="#38bdf8" fillColor="#0284c7" fillOpacity={0.85}>
                <Popup>
                  <strong>💧 {ps.name}</strong>
                  <br />
                  KMC Telemetry: {ps.status}
                </Popup>
              </CircleMarker>
            ))}

          {floodAlerts.map((f) => (
            <CircleMarker key={f.id} center={[f.lat, f.lng]} radius={10} color="#ef4444" fillOpacity={0.7}>
              <Popup>
                <strong>{f.location}</strong>
                <br />
                {f.depth}
                <br />
                <em>{f.ai_tag}</em>
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>
    </div>
  );
}