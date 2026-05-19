import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Anchor,
  BarChart3,
  Bell,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Compass,
  Crosshair,
  Database,
  Eye,
  FileBarChart,
  FileDown,
  LifeBuoy,
  LockKeyhole,
  LogIn,
  LogOut,
  Map,
  Printer,
  Radio,
  Radar,
  Sailboat,
  Save,
  Send,
  Search,
  Settings,
  Shield,
  Ship,
  Split,
  UserCheck,
  UserX,
  UserRound,
  Video,
  TrendingUp,
} from "lucide-react";

import { StatusBadge } from "../components/ui/StatusBadge.jsx";
import palPortLogo from "../assets/pal-port-logo.webp";
import {
  acknowledgeAlert,
  assignBerth,
  createBerth,
  createVessel,
  createVisit,
  getAlerts,
  getBerths,
  getDashboard,
  getReports,
  getVessels,
  getVisits,
  recommendBerths,
  recordVisitEvent,
} from "../services/api.js";


const navItems = [
  ["dashboard", "Dashboard", BarChart3],
  ["tracking", "Live Tracking", Radar],
  ["visits", "Vessel Visits", Ship],
  ["planning", "Berth Planning", Anchor],
  ["alerts", "Alerts", Bell],
  ["reports", "Reports", FileBarChart],
  ["settings", "Settings", Settings],
];

const visitEventActions = [
  ["arrival", "Arrival"],
  ["berth_start", "Berth start"],
  ["berth_end", "Berth end"],
  ["departure", "Departure"],
];

const emptyVessel = {
  name: "",
  imo_number: "",
  mmsi: "",
  call_sign: "",
  vessel_type: "cargo",
  loa_m: "",
  beam_m: "",
  draught_m: "",
  flag: "",
  owner: "",
  agent: "",
};

const emptyBerth = {
  code: "",
  name: "",
  length_m: "",
  max_draught_m: "",
  cargo_classes: "",
  status: "available",
};

const emptyVisit = {
  vessel: "",
  unidentified_name: "",
  eta: "",
  cargo_class: "",
  priority: 2,
  status: "expected",
};

const emptyBerthingRequest = {
  captain_name: "",
  contact: "",
  company_name: "",
  agent_name: "",
  email: "",
  phone: "",
  vessel_name: "",
  imo_number: "",
  vessel_type: "",
  gross_tonnage: "",
  mmsi: "",
  loa_m: "",
  draught_m: "",
  eta: "",
  arrival_start: "",
  arrival_end: "",
  duration_hours: "24",
  last_port: "",
  cargo_class: "",
  cargo_quantity: "",
  notes: "",
};


function asLocalDateTime(value) {
  if (!value) return "Not set";
  return new Date(value).toLocaleString([], {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function minutesLabel(minutes) {
  if (minutes === null || minutes === undefined) return "Not started";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return remaining ? `${hours}h ${remaining}m` : `${hours}h`;
}

function toNumberOrNull(value) {
  return value === "" ? null : Number(value);
}

function statusTone(status) {
  if (status === "berthed" || status === "available") return "success";
  if (status === "departed") return "neutral";
  if (status === "waiting" || status === "occupied") return "warning";
  return "neutral";
}


export function HomePage() {
  const [appMode, setAppMode] = useState("landing");
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [loginStatus, setLoginStatus] = useState(null);
  const [activeSection, setActiveSection] = useState("dashboard");
  const [dashboard, setDashboard] = useState(null);
  const [reports, setReports] = useState(null);
  const [vessels, setVessels] = useState([]);
  const [berths, setBerths] = useState([]);
  const [visits, setVisits] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [selectedVisitId, setSelectedVisitId] = useState("");
  const [recommendation, setRecommendation] = useState(null);
  const [vesselForm, setVesselForm] = useState(emptyVessel);
  const [berthForm, setBerthForm] = useState(emptyBerth);
  const [visitForm, setVisitForm] = useState(emptyVisit);
  const [berthingRequest, setBerthingRequest] = useState(emptyBerthingRequest);
  const [requestStatus, setRequestStatus] = useState(null);
  const [status, setStatus] = useState({ kind: "loading", message: "Syncing operations data" });

  const selectedVisit = useMemo(
    () => visits.find((visit) => String(visit.id) === String(selectedVisitId)),
    [selectedVisitId, visits],
  );

  const counts = dashboard?.counts ?? {};
  const openAlerts = counts.open_alerts ?? 0;
  const occupiedBerths = berths.filter((berth) => berth.status === "occupied").length;
  const availableBerths = berths.filter((berth) => berth.status === "available").length;
  const liveVisits = visits.filter((visit) => !["departed", "closed"].includes(visit.status));

  async function loadData() {
    const [dashboardData, reportData, vesselData, berthData, visitData, alertData] = await Promise.all([
      getDashboard(),
      getReports(),
      getVessels(),
      getBerths(),
      getVisits(),
      getAlerts(),
    ]);
    setDashboard(dashboardData);
    setReports(reportData);
    setVessels(vesselData);
    setBerths(berthData);
    setVisits(visitData);
    setAlerts(alertData);
    setSelectedVisitId((current) => current || String(visitData[0]?.id ?? ""));
    setStatus({ kind: "success", message: "Live API connected" });
  }

  useEffect(() => {
    loadData().catch((error) => {
      setStatus({ kind: "error", message: error.message });
    });
  }, []);

  async function handleCreateVessel(event) {
    event.preventDefault();
    await createVessel({
      ...vesselForm,
      loa_m: toNumberOrNull(vesselForm.loa_m),
      beam_m: toNumberOrNull(vesselForm.beam_m),
      draught_m: toNumberOrNull(vesselForm.draught_m),
    });
    setVesselForm(emptyVessel);
    await loadData();
  }

  async function handleCreateBerth(event) {
    event.preventDefault();
    await createBerth({
      ...berthForm,
      length_m: Number(berthForm.length_m),
      max_draught_m: Number(berthForm.max_draught_m),
    });
    setBerthForm(emptyBerth);
    await loadData();
  }

  async function handleCreateVisit(event) {
    event.preventDefault();
    await createVisit({
      ...visitForm,
      vessel: visitForm.vessel || null,
      eta: visitForm.eta ? new Date(visitForm.eta).toISOString() : null,
      priority: Number(visitForm.priority),
    });
    setVisitForm(emptyVisit);
    await loadData();
  }

  async function handleRecommend() {
    if (!selectedVisitId) return;
    setRecommendation(await recommendBerths(selectedVisitId));
  }

  async function handleAssign(berthId) {
    if (!selectedVisitId) return;
    await assignBerth(selectedVisitId, berthId);
    setRecommendation(null);
    await loadData();
  }

  async function handleEvent(eventType) {
    if (!selectedVisitId) return;
    await recordVisitEvent(selectedVisitId, eventType);
    await loadData();
  }

  async function handleAcknowledgeAlert(alertId) {
    await acknowledgeAlert(alertId);
    await loadData();
  }

  async function handleBerthingRequest(event) {
    event.preventDefault();
    setRequestStatus({ kind: "loading", message: "Submitting berth request..." });

    try {
      const vessel = await createVessel({
        name: berthingRequest.vessel_name,
        imo_number: berthingRequest.imo_number,
        mmsi: berthingRequest.mmsi,
        vessel_type: berthingRequest.vessel_type || "cargo",
        loa_m: toNumberOrNull(berthingRequest.loa_m),
        draught_m: toNumberOrNull(berthingRequest.draught_m),
        owner: berthingRequest.company_name,
        agent: berthingRequest.agent_name || berthingRequest.captain_name,
        operating_notes: [
          `Contact: ${berthingRequest.email || berthingRequest.contact} ${berthingRequest.phone}`.trim(),
          `Gross tonnage: ${berthingRequest.gross_tonnage || "Not provided"}`,
          `Arrival window: ${berthingRequest.arrival_start || berthingRequest.eta || "Not provided"} to ${berthingRequest.arrival_end || "Not provided"}`,
          `Duration: ${berthingRequest.duration_hours || "Not provided"} hours`,
          `Last port: ${berthingRequest.last_port || "Not provided"}`,
          berthingRequest.notes ? `Special handling: ${berthingRequest.notes}` : "",
        ].filter(Boolean).join(". "),
      });

      await createVisit({
        vessel: vessel.id,
        eta: (berthingRequest.arrival_start || berthingRequest.eta) ? new Date(berthingRequest.arrival_start || berthingRequest.eta).toISOString() : null,
        cargo_class: berthingRequest.cargo_class,
        priority: 2,
        status: "expected",
        notes: [
          "Public berthing request.",
          `Agent: ${berthingRequest.agent_name || berthingRequest.captain_name || "Not provided"}`,
          `Company: ${berthingRequest.company_name || "Not provided"}`,
          `Contact: ${berthingRequest.email || berthingRequest.contact || "Not provided"} ${berthingRequest.phone}`.trim(),
          `Cargo quantity: ${berthingRequest.cargo_quantity || "Not provided"} MT`,
          berthingRequest.notes ? `Special handling: ${berthingRequest.notes}` : "",
        ].filter(Boolean).join(" "),
      });

      setBerthingRequest(emptyBerthingRequest);
      setRequestStatus({ kind: "success", message: "Berthing request submitted. PAL operations will review and confirm availability." });
      await loadData();
    } catch (error) {
      setRequestStatus({ kind: "error", message: error.message });
    }
  }

  function handleLogin(event) {
    event.preventDefault();
    if (!loginForm.email || !loginForm.password) {
      setLoginStatus({ kind: "error", message: "Enter your email and password." });
      return;
    }
    setLoginStatus(null);
    setAppMode("console");
  }

  function handleLogout() {
    setLoginStatus(null);
    setLoginForm({ email: "", password: "" });
    setActiveSection("dashboard");
    setAppMode("login");
  }

  const ActiveIcon = navItems.find(([id]) => id === activeSection)?.[2] ?? BarChart3;
  const statusBadgeTone = status.kind === "success" ? "success" : status.kind === "error" ? "danger" : "neutral";

  if (appMode === "landing") {
    return (
      <LandingPage
        onLogin={() => setAppMode("login")}
        onRequestBerth={() => setAppMode("request")}
      />
    );
  }

  if (appMode === "login") {
    return (
      <LoginPage
        form={loginForm}
        setForm={setLoginForm}
        status={loginStatus}
        onSubmit={handleLogin}
        onBack={() => setAppMode("landing")}
      />
    );
  }

  if (appMode === "request") {
    return (
      <CaptainBerthingRequestPage
        form={berthingRequest}
        setForm={setBerthingRequest}
        status={requestStatus}
        onSubmit={handleBerthingRequest}
        onBack={() => setAppMode("landing")}
        onLogin={() => setAppMode("login")}
      />
    );
  }

  return (
    <div className="pal-shell">
      <aside className="pal-sidebar">
        <div className="brand-block">
          <img className="brand-logo" src={palPortLogo} alt="Port Authority of Limbe logo" />
          <div>
            <p>Port Authority of Limbe</p>
            <h1>PAL Maritime</h1>
          </div>
        </div>

        <nav className="nav-stack" aria-label="PAL application sections">
          {navItems.map(([id, label, Icon]) => (
            <button
              className={activeSection === id ? "nav-item nav-item--active" : "nav-item"}
              key={id}
              type="button"
              onClick={() => setActiveSection(id)}
            >
              <Icon size={18} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-status">
          <div className="sidebar-user-avatar">HM</div>
          <div>
            <strong>Harbour Master</strong>
            <span>{status.kind === "success" ? "Online" : "Connecting"}</span>
          </div>
        </div>
        <button className="sidebar-logout" type="button" onClick={handleLogout}>
          <LogOut size={17} />
          <span>Logout</span>
        </button>
      </aside>

      <main className="pal-main">
        <header className="topbar">
          <div>
            <p className="eyebrow">Port Authority of Limbe</p>
            <h2><ActiveIcon size={26} /> {navItems.find(([id]) => id === activeSection)?.[1]}</h2>
          </div>
          <div className="topbar-actions">
            <label className="search-box" aria-label="Search operations">
              <Search size={16} />
              <input type="search" placeholder="Search vessel, berth, IMO" />
            </label>
            <StatusBadge tone={statusBadgeTone}>{status.message}</StatusBadge>
            <button className="icon-button" type="button" aria-label="Refresh data" onClick={loadData}>
              <Activity size={18} />
            </button>
            <div className="user-chip" aria-label="Current user">
              <UserRound size={18} />
              <span>Ops</span>
            </div>
          </div>
        </header>

        {activeSection === "dashboard" && (
          <DashboardScreen
            counts={counts}
            visits={visits}
            availableBerths={availableBerths}
            occupiedBerths={occupiedBerths}
            openAlerts={openAlerts}
          />
        )}
        {activeSection === "tracking" && <LiveTrackingScreen visits={liveVisits} />}
        {activeSection === "visits" && (
          <VisitsScreen
            vessels={vessels}
            visits={visits}
            visitForm={visitForm}
            setVisitForm={setVisitForm}
            onCreateVisit={handleCreateVisit}
          />
        )}
        {activeSection === "planning" && (
          <PlanningScreen
            visits={visits}
            selectedVisit={selectedVisit}
            selectedVisitId={selectedVisitId}
            setSelectedVisitId={setSelectedVisitId}
            recommendation={recommendation}
            berths={berths}
            onRecommend={handleRecommend}
            onAssign={handleAssign}
            onEvent={handleEvent}
          />
        )}
        {activeSection === "alerts" && <AlertsScreen alerts={alerts} openAlerts={openAlerts} visits={visits} onAcknowledge={handleAcknowledgeAlert} />}
        {activeSection === "reports" && <ReportsScreen reports={reports} berths={berths} />}
        {activeSection === "settings" && (
          <SettingsScreen
            berthForm={berthForm}
            setBerthForm={setBerthForm}
            vesselForm={vesselForm}
            setVesselForm={setVesselForm}
            onCreateBerth={handleCreateBerth}
            onCreateVessel={handleCreateVessel}
            berths={berths}
          />
        )}
      </main>
    </div>
  );
}


function DashboardScreen({ counts, visits, availableBerths, occupiedBerths, openAlerts }) {
  return (
    <div className="screen-stack">
      <section className="ops-strip">
        <div className="ops-strip__item">
          <Radar size={18} />
          <div>
            <span>Monitoring mode</span>
            <strong>Manual + AIS-ready</strong>
          </div>
        </div>
        <div className="ops-strip__item">
          <Map size={18} />
          <div>
            <span>Active zone</span>
            <strong>Limbe Harbour</strong>
          </div>
        </div>
        <div className="ops-strip__item">
          <LifeBuoy size={18} />
          <div>
            <span>Control status</span>
            <strong>{openAlerts ? `${openAlerts} alert open` : "Clear"}</strong>
          </div>
        </div>
      </section>

      <section className="metric-grid" aria-label="Operational metrics">
        <Metric icon={CalendarClock} label="Expected" value={counts.expected ?? 0} />
        <Metric icon={Clock3} label="Waiting" value={counts.waiting ?? 0} />
        <Metric icon={Anchor} label="Berthed" value={counts.berthed ?? 0} tone="success" />
        <Metric icon={CheckCircle2} label="Departed" value={counts.departed ?? 0} />
        <Metric icon={AlertTriangle} label="Open alerts" value={openAlerts} tone="warning" />
      </section>

      <section className="dashboard-grid">
        <Panel eyebrow="Live tracking" title="Maritime Zones - Port Authority of Limbe" wide>
          <MaritimeZoneMap visits={visits} compact />
        </Panel>
        <Panel eyebrow="Berth pressure" title="Capacity status">
          <div className="capacity-ring">
            <div>
              <strong>{occupiedBerths}</strong>
              <span>occupied</span>
            </div>
          </div>
          <div className="capacity-list">
            <div><span>Available berths</span><strong>{availableBerths}</strong></div>
            <div><span>Occupied berths</span><strong>{occupiedBerths}</strong></div>
            <div><span>Configured berths</span><strong>{availableBerths + occupiedBerths}</strong></div>
          </div>
        </Panel>
        <Panel eyebrow="Live visits" title="Vessel visit board" wide>
          <VisitTable visits={visits} />
        </Panel>
        <Panel eyebrow="Operational queue" title="Next actions">
          <div className="queue-list">
            {visits.slice(0, 4).map((visit) => (
              <article key={visit.id}>
                <span>{visit.reference}</span>
                <strong>{visit.vessel_name}</strong>
                <small>{visit.assigned_berth_code || "Awaiting berth"} | {visit.status}</small>
              </article>
            ))}
          </div>
        </Panel>
      </section>
    </div>
  );
}

function MaritimeZoneMap({ visits, compact = false }) {
  const targets = [
    {
      name: visits[0]?.vessel_name || "MV Sea Pioneer",
      className: "maritime-target--west",
      tone: "amber",
    },
    {
      name: visits[1]?.vessel_name || "MV Pacific Dawn",
      className: "maritime-target--east",
      tone: "blue",
    },
    {
      name: "MV Atlantic Star",
      className: "maritime-target--south",
      tone: "green",
    },
    {
      name: "Unknown Target",
      className: "maritime-target--north",
      tone: "slate",
    },
  ];

  return (
    <div className={compact ? "maritime-map maritime-map--compact" : "maritime-map"}>
      <div className="zone-legend">
        <strong>Zone Legend</strong>
        <div><span className="legend-dot legend-dot--outer" />Outer Detection Zone</div>
        <div><span className="legend-dot legend-dot--approach" />Approach Zone</div>
        <div><span className="legend-dot legend-dot--harbour" />Harbour Zone</div>
        <div><span className="legend-dot legend-dot--berth" />Berth Zone</div>
      </div>

      <div className="zone-ring zone-ring--outer" />
      <div className="zone-ring zone-ring--approach" />
      <div className="zone-ring zone-ring--harbour" />
      <div className="zone-ring zone-ring--berth" />

      {targets.map((target) => (
        <div className={`maritime-target ${target.className}`} key={target.name}>
          <span>{target.name}</span>
          <i className={`target-marker target-marker--${target.tone}`} />
        </div>
      ))}
    </div>
  );
}

function LiveTrackingScreen({ visits }) {
  const trackRows = [
    {
      name: "MV Pacific Dawn",
      imo: "9234567",
      mmsi: "636019123",
      source: "AIS",
      speed: "12.3",
      heading: "045°",
      zone: "Approach Zone",
      status: "Confirmed",
    },
    {
      name: "MV Atlantic Star",
      imo: "9198234",
      mmsi: "636019456",
      source: "AIS",
      speed: "0.0",
      heading: "180°",
      zone: "Berth Zone",
      status: "Berthed",
    },
    {
      name: "MV Sea Pioneer",
      imo: "9176543",
      mmsi: "636019789",
      source: "AIS",
      speed: "3.2",
      heading: "270°",
      zone: "Harbour Zone",
      status: "Waiting",
    },
    {
      name: "MV Cameroon Express",
      imo: "9145678",
      mmsi: "636019012",
      source: "Radar",
      speed: "0.1",
      heading: "175°",
      zone: "Berth Zone",
      status: "Berthed",
    },
    {
      name: "Unknown Vessel",
      imo: "-",
      mmsi: "-",
      source: "Radar",
      speed: "8.5",
      heading: "120°",
      zone: "Outer Detection",
      status: "Unidentified",
    },
  ];

  return (
    <div className="tracking-screen">
      <section className="tracking-summary-grid">
        <TrackingMetric icon={Radio} label="AIS Tracks" value="4" />
        <TrackingMetric icon={Radar} label="Radar Contacts" value="2" />
        <TrackingMetric icon={Video} label="Camera Detections" value="0" muted />
        <TrackingMetric icon={UserRound} label="Unidentified" value="1" warning />
      </section>

      <section className="tracking-content-grid">
        <div className="tracking-table-card">
          <table className="tracking-table">
            <thead>
              <tr>
                <th>Vessel Name</th>
                <th>IMO / MMSI</th>
                <th>Source</th>
                <th>Speed</th>
                <th>Heading</th>
                <th>Zone</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {trackRows.map((row) => (
                <tr key={row.name}>
                  <td>
                    <div className="vessel-name-cell">
                      <Ship size={14} />
                      <strong>{row.name}</strong>
                    </div>
                  </td>
                  <td>
                    <div className="muted-stack">
                      <strong>{row.imo}</strong>
                      <span>{row.mmsi}</span>
                    </div>
                  </td>
                  <td><span className="source-pill">{row.source}</span></td>
                  <td>{row.speed}<br /><span className="table-muted">kts</span></td>
                  <td>{row.heading}</td>
                  <td>{row.zone}</td>
                  <td><span className={`track-status track-status--${row.status.toLowerCase()}`}>{row.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <aside className="tracking-side-panel">
          <section className="tracking-action-card">
            <h3>Track Actions</h3>
            <div className="tracking-actions">
              <button type="button"><CheckCircle2 size={16} />Confirm Vessel</button>
              <button className="tracking-action-secondary" type="button"><Crosshair size={16} />Merge Tracks</button>
              <button className="tracking-action-secondary" type="button"><Split size={16} />Split Track</button>
              <button className="tracking-action-secondary" type="button"><Ship size={16} />Create Visit</button>
              <button className="tracking-action-danger" type="button"><UserX size={16} />Dismiss Target</button>
            </div>
          </section>

          <section className="unidentified-card">
            <h3>Unidentified Vessel</h3>
            <div className="radar-contact-card">
              <strong><Radar size={15} /> Radar Contact</strong>
              <dl>
                <div><dt>Position:</dt><dd>4.020°N, 9.180°E</dd></div>
                <div><dt>Speed:</dt><dd>8.5 knots</dd></div>
                <div><dt>Heading:</dt><dd>120°</dd></div>
                <div><dt>First Detected:</dt><dd>14:15</dd></div>
              </dl>
            </div>
            <div className="mini-radar-card">
              <div className="mini-radar-ring" />
              <div className="mini-radar-sweep" />
              <span />
            </div>
          </section>
        </aside>
      </section>
    </div>
  );
}

function TrackingMetric({ icon: Icon, label, value, muted = false, warning = false }) {
  return (
    <article className="tracking-metric">
      <div className={warning ? "tracking-metric-icon tracking-metric-icon--warning" : muted ? "tracking-metric-icon tracking-metric-icon--muted" : "tracking-metric-icon"}>
        <Icon size={18} />
      </div>
      <strong>{value}</strong>
      <span>{label}</span>
    </article>
  );
}

function VisitsScreen({ vessels, visits, visitForm, setVisitForm, onCreateVisit }) {
  return (
    <section className="dashboard-grid">
      <Panel eyebrow="Vessel visits" title="Port call register" wide>
        <VisitTable visits={visits} />
      </Panel>
      <form className="panel form-panel" onSubmit={onCreateVisit}>
        <p className="eyebrow">Pre-arrival</p>
        <h3>Create vessel visit</h3>
        <div className="form-grid form-grid--single">
          <label>
            Vessel
            <select value={visitForm.vessel} onChange={(event) => setVisitForm({ ...visitForm, vessel: event.target.value })}>
              <option value="">Unidentified / manual entry</option>
              {vessels.map((vessel) => (
                <option key={vessel.id} value={vessel.id}>{vessel.name}</option>
              ))}
            </select>
          </label>
          <Input label="Unidentified name" value={visitForm.unidentified_name} onChange={(unidentified_name) => setVisitForm({ ...visitForm, unidentified_name })} />
          <Input label="ETA" type="datetime-local" value={visitForm.eta} onChange={(eta) => setVisitForm({ ...visitForm, eta })} />
          <Input label="Cargo class" value={visitForm.cargo_class} onChange={(cargo_class) => setVisitForm({ ...visitForm, cargo_class })} />
          <label>
            Priority
            <select value={visitForm.priority} onChange={(event) => setVisitForm({ ...visitForm, priority: event.target.value })}>
              <option value="1">Low</option>
              <option value="2">Normal</option>
              <option value="3">High</option>
              <option value="4">Urgent</option>
            </select>
          </label>
        </div>
        <button type="submit">Create visit</button>
      </form>
    </section>
  );
}

function PlanningScreen({ visits, selectedVisit, selectedVisitId, setSelectedVisitId, recommendation, berths, onRecommend, onAssign, onEvent }) {
  const queue = visits
    .filter((visit) => ["expected", "approaching", "waiting"].includes(visit.status))
    .slice(0, 5)
    .map((visit) => ({
      id: visit.id,
      name: visit.vessel_name,
      priority: Number(visit.priority) >= 3 ? "High" : Number(visit.priority) === 2 ? "Medium" : "Low",
      priorityClass: Number(visit.priority) >= 3 ? "high" : Number(visit.priority) === 2 ? "medium" : "low",
      eta: asLocalDateTime(visit.eta),
      loa: visit.loa_m ? `${visit.loa_m}m` : "Not set",
      draught: visit.draught_m ? `${visit.draught_m}m` : "Not set",
      cargo: visit.cargo_class || "Not set",
    }));

  const berthStatuses = berths.map((berth) => {
    const currentVisit = visits.find((visit) => visit.assigned_berth === berth.id && !["departed", "closed"].includes(visit.status));
    return {
      code: berth.code,
      status: berth.status,
      statusClass: berth.status,
      length: `${berth.length_m}m`,
      draught: `${berth.max_draught_m}m`,
      cargo: berth.cargo_classes || "Any cargo",
      available: berth.status === "available" ? "Now" : "Pending release",
      current: currentVisit?.vessel_name || "",
    };
  });

  const recommended = recommendation?.recommended?.[0];
  const recommendedBerthId = recommended?.berth_id;
  const selectedBerth = berths.find((berth) => berth.id === recommendedBerthId);

  return (
    <section className="allocation-screen">
      <div className="allocation-titlebar">
        <div>
          <h3>Berth Planning & Allocation</h3>
          <p>Intelligent berth recommendation and conflict resolution</p>
        </div>
        <div className="auto-assignment-pill">Auto-Assignment: <strong>Enabled</strong></div>
      </div>

      <div className="allocation-grid">
        <aside className="allocation-left">
          <section className="allocation-card">
            <div className="allocation-card-header">
              <h4>Waiting Queue</h4>
              <p>Ordered by priority and ETA</p>
            </div>
            <div className="queue-vessels">
              {queue.length ? queue.map((item) => (
                <article key={item.id}>
                  <div className="queue-vessel-head">
                    <strong>{item.name}</strong>
                    <span className={`priority-badge priority-badge--${item.priorityClass}`}>{item.priority}</span>
                  </div>
                  <dl>
                    <div><dt>ETA:</dt><dd>{item.eta}</dd></div>
                    <div><dt>LOA:</dt><dd>{item.loa}</dd></div>
                    <div><dt>Draught:</dt><dd>{item.draught}</dd></div>
                    <div><dt>Cargo:</dt><dd>{item.cargo}</dd></div>
                  </dl>
                </article>
              )) : <article><strong>No waiting vessels</strong><p>New public and internal visit requests will appear here.</p></article>}
            </div>
          </section>

          <section className="allocation-card constraint-card">
            <div className="allocation-card-header">
              <h4>Constraint Checks</h4>
            </div>
            <div className="constraint-list">
              <ConstraintItem title="Berth Availability" detail={selectedBerth ? `${selectedBerth.code} is ${selectedBerth.status}` : "Run recommendation to evaluate berths"} />
              <ConstraintItem title="Vessel Dimensions" detail={selectedBerth ? `Length limit ${selectedBerth.length_m}m` : "Awaiting selected berth"} />
              <ConstraintItem title="Draught Compatibility" detail={selectedBerth ? `Max draught ${selectedBerth.max_draught_m}m` : "Awaiting selected berth"} />
              <ConstraintItem title="Cargo Restrictions" detail={selectedBerth?.cargo_classes || selectedVisit?.cargo_class || "No cargo class selected"} />
            </div>
          </section>
        </aside>

        <section className="allocation-card recommendation-card">
          <div className="recommendation-title">
            <TrendingUp size={22} />
            <h4>Berth Recommendation</h4>
          </div>

          <label className="allocation-select">
            Vessel
            <select value={selectedVisitId} onChange={(event) => setSelectedVisitId(event.target.value)}>
              {visits.map((visit) => (
                <option key={visit.id} value={visit.id}>
                  {visit.reference} - {visit.vessel_name}
                </option>
              ))}
            </select>
          </label>

          <div className="recommendation-facts">
            <div><span>Vessel</span><strong>{selectedVisit?.vessel_name || "MV Pacific Dawn"}</strong></div>
            <div><span>Recommended Berth</span><strong className="berth-code-large">{recommended?.berth_code || "B2"}</strong></div>
            <div><span>Confidence Score</span><strong>{recommended ? `${recommended.score}%` : "Run check"}</strong></div>
          </div>
          <div className="confidence-bar"><span /></div>

          <div className="reason-block">
            <strong>Reason Codes</strong>
            <ul>
              {(recommended?.reasons || ["Select a visit and refresh recommendation to evaluate berth constraints."]).map((reason) => (
                <li key={reason}><CheckCircle2 size={16} />{reason}</li>
              ))}
            </ul>
          </div>

          <div className="alternative-block">
            <strong>Alternative Berths</strong>
            {(recommendation?.recommended || []).slice(1, 3).map((item) => (
              <article key={item.berth_id}><div><strong>{item.berth_code}</strong><span>{item.score}% match</span></div><p>{item.reasons?.[0] || "Feasible allocation"}</p></article>
            ))}
            {!recommendation?.recommended?.length && <article><div><strong>Pending</strong><span>0% match</span></div><p>Refresh recommendation to load alternatives.</p></article>}
          </div>

          <div className="allocation-actions">
            <button type="button" onClick={onRecommend}>Refresh Recommendation</button>
            <button type="button" onClick={() => recommendedBerthId && onAssign(recommendedBerthId)}>
              <CheckCircle2 size={16} />Accept Recommendation
            </button>
            <button className="allocation-secondary" type="button">Override Recommendation</button>
            <button className="allocation-danger" type="button">View Conflict Details</button>
          </div>
        </section>

        <aside className="allocation-card berth-status-card">
          <div className="allocation-card-header">
            <h4>Berth Status</h4>
          </div>
          <div className="berth-status-list">
            {berthStatuses.map((berth) => (
              <article key={berth.code}>
                <div className="berth-status-head">
                  <div><Anchor size={18} /><strong>{berth.code}</strong></div>
                  <span className={`berth-state berth-state--${berth.statusClass}`}>{berth.status}</span>
                </div>
                <dl>
                  <div><dt>Length:</dt><dd>{berth.length}</dd></div>
                  <div><dt>Max Draught:</dt><dd>{berth.draught}</dd></div>
                  <div><dt>Cargo Type:</dt><dd>{berth.cargo}</dd></div>
                  <div><dt>Available:</dt><dd className={berth.overdue ? "overdue-text" : ""}>{berth.available}</dd></div>
                  {berth.current && <div><dt>Current:</dt><dd>{berth.current}</dd></div>}
                </dl>
              </article>
            ))}
          </div>
        </aside>
      </div>
    </section>
  );
}

function ConstraintItem({ title, detail }) {
  return (
    <article>
      <CheckCircle2 size={16} />
      <div>
        <strong>{title}</strong>
        <span>{detail}</span>
      </div>
    </article>
  );
}

function AlertsScreen({ alerts, openAlerts, visits, onAcknowledge }) {
  const openAlertRows = alerts.filter((alert) => !alert.is_acknowledged);

  return (
    <section className="dashboard-grid">
      <Panel eyebrow="Control-room alerts" title="Operational exceptions" wide>
        <div className="alert-list">
          <article className="alert-row alert-row--warning">
            <AlertTriangle size={20} />
            <div>
              <strong>{openAlerts} open alert{openAlerts === 1 ? "" : "s"}</strong>
              <span>Expected arrivals, berth conflicts, and sensor exceptions appear here.</span>
            </div>
          </article>
          {openAlertRows.map((alert) => (
            <article className="alert-row" key={alert.id}>
              <AlertTriangle size={20} />
              <div>
                <strong>{alert.alert_type}</strong>
                <span>{alert.message || alert.vessel_name || alert.visit_reference || "Operational alert"}</span>
              </div>
              <button type="button" onClick={() => onAcknowledge(alert.id)}>Acknowledge</button>
            </article>
          ))}
          {!openAlertRows.length && visits.filter((visit) => visit.status === "waiting").map((visit) => (
            <article className="alert-row" key={visit.id}>
              <Clock3 size={20} />
              <div>
                <strong>{visit.vessel_name} is waiting</strong>
                <span>{visit.reference} assigned to {visit.assigned_berth_code || "no berth"}.</span>
              </div>
            </article>
          ))}
          {!openAlertRows.length && !visits.some((visit) => visit.status === "waiting") && (
            <article className="alert-row">
              <CheckCircle2 size={20} />
              <div>
                <strong>No active backend alerts</strong>
                <span>New alerts from the operations API will appear here for acknowledgement.</span>
              </div>
            </article>
          )}
        </div>
      </Panel>
      <Panel eyebrow="Notification rules" title="Configured triggers">
        <div className="rule-list">
          <div><Radar size={18} /><span>Zone entry detection</span></div>
          <div><Anchor size={18} /><span>Berth conflict warning</span></div>
          <div><Clock3 size={18} /><span>Overstay threshold</span></div>
          <div><Database size={18} /><span>Sensor feed unavailable</span></div>
        </div>
      </Panel>
    </section>
  );
}

function ReportsScreen({ reports, berths }) {
  return (
    <section className="reports-screen">
      <div className="reports-titlebar">
        <div>
          <h3>Reports & Analytics</h3>
          <p>Operational metrics and performance analysis</p>
        </div>
        <div className="reports-actions">
          <button className="report-action-button" type="button"><FileBarChart size={16} />Export PDF</button>
          <button className="report-action-button" type="button"><FileDown size={16} />Export Excel</button>
          <button className="report-action-button" type="button"><Printer size={16} />Print</button>
        </div>
      </div>

      <section className="report-metrics-grid">
        <ReportMetric label="Avg Harbour Stay" value="12.4 hrs" delta="-8%" />
        <ReportMetric label="Avg Berth Stay" value="8.7 hrs" delta="-5%" />
        <ReportMetric label="Avg Turnaround" value="17.1 hrs" delta="-12%" />
        <ReportMetric label="Total Vessel Visits" value={reports?.total_visits || 142} delta="+15%" positive />
      </section>

      <section className="filters-card">
        <h4>Filters</h4>
        <div className="filter-grid">
          <label>Date Range<input type="text" placeholder="Select range" /></label>
          <label>Vessel Type<select defaultValue="all"><option value="all">All Types</option></select></label>
          <label>Cargo Class<select defaultValue="all"><option value="all">All Classes</option></select></label>
          <label>Berth<select defaultValue="all"><option value="all">All Berths</option></select></label>
          <label>Status<select defaultValue="all"><option value="all">All Status</option></select></label>
        </div>
      </section>

      <section className="charts-grid">
        <ChartCard title="Berth Utilization (%)">
          <BarChart bars={[86, 72, 68, 92, 45, 79]} labels={["B1", "B2", "B3", "B4", "B5", "B6"]} />
        </ChartCard>
        <ChartCard title="Daily Arrivals">
          <LineChart color="green" values={[8, 12, 10, 15, 11, 14, 9]} labels={["May 6", "May 7", "May 8", "May 9", "May 10", "", "May 12"]} />
        </ChartCard>
        <ChartCard title="Vessel Type Distribution">
          <PieChart />
        </ChartCard>
        <ChartCard title="Average Turnaround Time (hours)">
          <LineChart color="orange" values={[19, 16, 18, 16]} labels={["Week 1", "Week 2", "Week 3", "Week 4"]} max={20} />
        </ChartCard>
      </section>

      <section className="overstay-card">
        <h4>Recent Overstay Events</h4>
        <table>
          <thead>
            <tr>
              <th>Vessel Name</th>
              <th>Berth</th>
              <th>Scheduled Departure</th>
              <th>Actual Departure</th>
              <th>Overstay Duration</th>
              <th>Reason</th>
            </tr>
          </thead>
          <tbody>
            {[
              ["MV Cameroon Express", "B4", "12:00", "14:30", "2h 30m", "Cargo ops delayed"],
              ["MV West Wind", "B2", "08:00", "10:15", "2h 15m", "Weather conditions"],
              ["MV Southern Star", "B6", "16:00", "17:45", "1h 45m", "Pilot availability"],
            ].map(([name, berth, scheduled, actual, duration, reason]) => (
              <tr key={name}>
                <td>{name}</td>
                <td><strong>{berth}</strong></td>
                <td>{scheduled}</td>
                <td>{actual}</td>
                <td><span className="overstay-pill">{duration}</span></td>
                <td className="muted-cell">{reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </section>
  );
}

function ReportMetric({ label, value, delta, positive = false }) {
  return (
    <article className="report-metric">
      <span>{label}</span>
      <div>
        <strong>{value}</strong>
        <small className={positive ? "positive-delta" : ""}>{delta}</small>
      </div>
    </article>
  );
}

function ChartCard({ title, children }) {
  return (
    <article className="chart-card">
      <h4>{title}</h4>
      {children}
    </article>
  );
}

function BarChart({ bars, labels }) {
  return (
    <div className="bar-chart">
      <div className="chart-y-axis"><span>100</span><span>75</span><span>50</span><span>25</span><span>0</span></div>
      <div className="bar-plot">
        {bars.map((bar, index) => (
          <div className="bar-column" key={labels[index]}>
            <span style={{ height: `${bar}%` }} />
            <strong>{labels[index]}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function LineChart({ values, labels, color = "green", max = 16 }) {
  const points = values.map((value, index) => {
    const x = (index / (values.length - 1)) * 100;
    const y = 100 - (value / max) * 100;
    return `${x},${y}`;
  }).join(" ");

  return (
    <div className="line-chart">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline className={`line-path line-path--${color}`} points={points} />
        {values.map((value, index) => {
          const x = (index / (values.length - 1)) * 100;
          const y = 100 - (value / max) * 100;
          return <circle className={`line-dot line-dot--${color}`} key={`${value}-${index}`} cx={x} cy={y} r="2.1" />;
        })}
      </svg>
      <div className="line-labels">
        {labels.map((label, index) => <span key={`${label}-${index}`}>{label}</span>)}
      </div>
    </div>
  );
}

function PieChart() {
  return (
    <div className="pie-chart-wrap">
      <div className="pie-chart" />
      <span className="pie-label pie-label--container">Container 35%</span>
      <span className="pie-label pie-label--bulk">Bulk Carrier 28%</span>
      <span className="pie-label pie-label--general">General Cargo 22%</span>
      <span className="pie-label pie-label--tanker">Tanker 15%</span>
    </div>
  );
}

function SettingsScreen({ berthForm, setBerthForm, vesselForm, setVesselForm, onCreateBerth, onCreateVessel, berths }) {
  const [activeSettingsPage, setActiveSettingsPage] = useState("zones");
  const settingsPages = [
    ["users", "Users & Roles", UserCheck],
    ["zones", "Maritime Zones", Map],
    ["berths", "Berth Master Data", Anchor],
    ["sensors", "Sensor Integrations", Radio],
    ["alerts", "Alert Rules", Bell],
    ["retention", "Data Retention", Database],
  ];

  return (
    <section className="settings-screen">
      <div className="settings-titlebar">
        <div>
          <h3>System Settings</h3>
          <p>Configure system parameters and administrative settings</p>
        </div>
        <button type="button"><Save size={16} />Save Changes</button>
      </div>

      <div className="settings-layout">
        <nav className="settings-subnav" aria-label="Settings sections">
          {settingsPages.map(([id, label, Icon]) => (
            <button
              className={activeSettingsPage === id ? "settings-subnav-item settings-subnav-item--active" : "settings-subnav-item"}
              key={id}
              type="button"
              onClick={() => setActiveSettingsPage(id)}
            >
              <Icon size={17} />
              {label}
            </button>
          ))}
        </nav>

        <div className="settings-content-card">
          {activeSettingsPage === "users" && <UsersRolesSettings onCreateVessel={onCreateVessel} vesselForm={vesselForm} setVesselForm={setVesselForm} />}
          {activeSettingsPage === "zones" && <MaritimeZonesSettings />}
          {activeSettingsPage === "berths" && <BerthMasterSettings berthForm={berthForm} setBerthForm={setBerthForm} onCreateBerth={onCreateBerth} berths={berths} />}
          {activeSettingsPage === "sensors" && <SensorSettings />}
          {activeSettingsPage === "alerts" && <AlertRulesSettings />}
          {activeSettingsPage === "retention" && <RetentionSettings />}
        </div>
      </div>
    </section>
  );
}

function SettingsHeader({ title, description, actionLabel }) {
  return (
    <div className="settings-content-header">
      <div>
        <h4>{title}</h4>
        <p>{description}</p>
      </div>
      {actionLabel && <button type="button">{actionLabel}</button>}
    </div>
  );
}

function MaritimeZonesSettings() {
  const zones = [
    ["Outer Detection Zone", "20 NM", "4.02°N, 9.20°E", "navy"],
    ["Approach Zone", "10 NM", "4.02°N, 9.20°E", "navy"],
    ["Harbour Zone", "5 NM", "4.01°N, 9.21°E", "blue"],
    ["Berth Zone", "2 NM", "4.01°N, 9.21°E", "blue"],
  ];

  return (
    <>
      <SettingsHeader title="Maritime Zones / Geofences" description="Define detection zones and monitoring areas" actionLabel="Add Zone" />
      <div className="settings-list">
        {zones.map(([name, radius, center, tone]) => (
          <article className="zone-setting-card" key={name}>
            <div className="zone-setting-title">
              <span className={`zone-setting-dot zone-setting-dot--${tone}`} />
              <h5>{name}</h5>
            </div>
            <button type="button">Edit</button>
            <dl>
              <div><dt>Radius:</dt><dd>{radius}</dd></div>
              <div><dt>Center Coordinates:</dt><dd>{center}</dd></div>
            </dl>
          </article>
        ))}
      </div>
    </>
  );
}

function BerthMasterSettings({ berthForm, setBerthForm, onCreateBerth, berths }) {
  return (
    <>
      <SettingsHeader title="Berth Master Data" description="Maintain berth dimensions, draught limits, cargo compatibility and status" actionLabel="Import Berths" />
      <form className="settings-form" onSubmit={onCreateBerth}>
        <Input label="Code" value={berthForm.code} onChange={(code) => setBerthForm({ ...berthForm, code })} required />
        <Input label="Name" value={berthForm.name} onChange={(name) => setBerthForm({ ...berthForm, name })} required />
        <Input label="Length (m)" type="number" value={berthForm.length_m} onChange={(length_m) => setBerthForm({ ...berthForm, length_m })} required />
        <Input label="Max draught (m)" type="number" value={berthForm.max_draught_m} onChange={(max_draught_m) => setBerthForm({ ...berthForm, max_draught_m })} required />
        <Input label="Cargo classes" value={berthForm.cargo_classes} onChange={(cargo_classes) => setBerthForm({ ...berthForm, cargo_classes })} placeholder="general,container" />
        <button type="submit">Add Berth</button>
      </form>
      <div className="settings-list settings-list--compact">
        {berths.map((berth) => (
          <article className="berth-setting-row" key={berth.id}>
            <div><Anchor size={18} /><strong>{berth.code}</strong><span>{berth.name}</span></div>
            <span>{berth.length_m}m length</span>
            <span>{berth.max_draught_m}m draught</span>
            <StatusBadge tone={statusTone(berth.status)}>{berth.status}</StatusBadge>
          </article>
        ))}
      </div>
    </>
  );
}

function UsersRolesSettings({ vesselForm, setVesselForm, onCreateVessel }) {
  return (
    <>
      <SettingsHeader title="Users & Roles" description="Manage internal users, external agents and operational access groups" actionLabel="Add User" />
      <div className="role-grid">
        {["Harbour Master", "VTS / Operations Officer", "Berth Planner", "Port Agent", "Management User"].map((role, index) => (
          <article key={role}>
            <UserCheck size={18} />
            <strong>{role}</strong>
            <span>{index === 0 ? "Full operational control" : "Configured permissions"}</span>
          </article>
        ))}
      </div>
      <form className="settings-form" onSubmit={onCreateVessel}>
        <Input label="Agent / Vessel Owner Name" value={vesselForm.agent} onChange={(agent) => setVesselForm({ ...vesselForm, agent, name: vesselForm.name || `${agent} Vessel` })} />
        <Input label="Reference Vessel Name" value={vesselForm.name} onChange={(name) => setVesselForm({ ...vesselForm, name })} required />
        <Input label="IMO number" value={vesselForm.imo_number} onChange={(imo_number) => setVesselForm({ ...vesselForm, imo_number })} />
        <button type="submit">Create Linked Registry Entry</button>
      </form>
    </>
  );
}

function SensorSettings() {
  return (
    <>
      <SettingsHeader title="Sensor Integrations" description="Manage AIS, radar, camera and manual observation feeds" actionLabel="Add Feed" />
      <div className="settings-list">
        {[
          ["AIS Shore Receiver", "Online", "Supplementary vessel identity and movement feed"],
          ["Coastal Radar", "Pending", "Primary non-AIS vessel detection source"],
          ["Camera / Video System", "Planned", "Visual confirmation of targets and berth activity"],
          ["VHF Manual Entry", "Online", "Operator-entered declarations for non-integrated communications"],
        ].map(([name, state, detail]) => (
          <article className="sensor-setting-row" key={name}><Radio size={18} /><div><strong>{name}</strong><span>{detail}</span></div><StatusBadge tone={state === "Online" ? "success" : "neutral"}>{state}</StatusBadge></article>
        ))}
      </div>
    </>
  );
}

function AlertRulesSettings() {
  return (
    <>
      <SettingsHeader title="Alert Rules" description="Configure operational alert triggers and notification behavior" actionLabel="Add Rule" />
      <div className="settings-list">
        {[
          ["Zone entry alert", "Notify when a target enters the outer detection zone."],
          ["Expected vessel mismatch", "Notify when an expected vessel fails to match a live track."],
          ["Berth conflict", "Warn when an allocation overlaps an existing berth window."],
          ["Sensor health", "Alert administrators when a feed becomes unavailable."],
        ].map(([title, detail]) => (
          <article className="rule-setting-row" key={title}><Bell size={18} /><div><strong>{title}</strong><span>{detail}</span></div><button type="button">Edit</button></article>
        ))}
      </div>
    </>
  );
}

function RetentionSettings() {
  return (
    <>
      <SettingsHeader title="Data Retention" description="Set retention periods for visits, alerts, audit logs and sensor events" />
      <div className="retention-grid">
        {[
          ["Operational records", "24 months"],
          ["Alerts", "24 months"],
          ["Audit logs", "36 months"],
          ["Raw sensor events", "6 months"],
        ].map(([label, value]) => (
          <article key={label}><Database size={18} /><span>{label}</span><strong>{value}</strong></article>
        ))}
      </div>
    </>
  );
}

function LandingPage({ onLogin, onRequestBerth }) {
  return (
    <main className="landing-page">
      <nav className="landing-nav">
        <span className="landing-brand-title"><img src={palPortLogo} alt="Port Authority of Limbe logo" /><strong>PAL Maritime Visibility</strong></span>
        <div className="landing-nav-links">
          <a href="#solutions">Solutions</a>
          <a href="#technology">Technology</a>
          <a href="#company">Company</a>
        </div>
        <button type="button" onClick={onRequestBerth}>Request Berthing</button>
      </nav>

      <section className="landing-hero">
        <div className="landing-hero-content">
          <h1>Master the Horizon: Real-Time Port Intelligence</h1>
          <p>Submit a public berthing request or explore our platform for comprehensive vessel visibility and port management.</p>
          <div className="landing-actions">
            <button type="button" onClick={onRequestBerth}>Request Berthing</button>
            <button className="landing-secondary" type="button" onClick={onLogin}>Login to Admin Dashboard</button>
          </div>
        </div>
      </section>

      <section className="landing-section" id="solutions">
        <div className="landing-section-heading">
          <h2>Product in Action</h2>
          <p>Unrivaled clarity for mission-critical operations.</p>
        </div>
        <div className="product-card-grid">
          <ProductCard title="Live Vessel Tracking" description="Monitor declared vessels, radar contacts, zones, and unidentified targets in one operational view." variant="telemetry" />
          <ProductCard title="Berth Planning" description="Review waiting vessels, berth availability, conflict checks, and recommended allocations before approval." variant="allocation" />
          <ProductCard title="Reports & Analytics" description="Track harbour stay, berth utilization, arrival trends, vessel mix, and overstay events." variant="analytics" />
        </div>
      </section>

      <section className="landing-section capability-section" id="technology">
        <div className="landing-section-heading">
          <h2>Core Capabilities</h2>
          <p>Engineered for high-stakes enterprise environments.</p>
        </div>
        <div className="capability-grid">
          <article><Radar size={18} /><strong>Real-Time Visibility</strong><span>AIS, radar, and camera fusion for total situational awareness. Monitor vessel movements in all weather conditions.</span></article>
          <article><Anchor size={18} /><strong>AI-Driven Berth Planning</strong><span>Optimize allocation with confidence recommendations. Reduce idle time and maximize quay utilization through predictive modeling.</span></article>
          <article><BarChart3 size={18} /><strong>Operational Analytics</strong><span>Actionable insights into berth utilization and harbour stay duration. Identify bottlenecks and streamline turnaround workflows.</span></article>
          <article><Shield size={18} /><strong>Enterprise Security</strong><span>Role-based permissions and secure telemetry links keep operational data restricted to authorized teams.</span></article>
        </div>
      </section>

      <section className="landing-metrics-strip">
        <div><strong>20%</strong><span>Increase in berth utilization</span></div>
        <div><strong>15%</strong><span>Reduction in turnaround times</span></div>
      </section>

      <section className="landing-cta" id="company">
        <h2>Transform Your Port Operations Today</h2>
        <p>Join leading authorities in establishing a new standard for maritime precision and efficiency.</p>
        <button type="button" onClick={onLogin}>Request a Demo</button>
      </section>

      <footer className="landing-footer">
        <span>Copyright 2024 PAL Maritime Visibility. Precision Port Operations.</span>
        <nav>
          <a href="#privacy">Privacy Policy</a>
          <a href="#terms">Terms of Service</a>
          <a href="#contact">Contact Us</a>
          <a href="#docs">Documentation</a>
        </nav>
      </footer>
    </main>
  );
}

function ProductCard({ title, description, variant }) {
  return (
    <article className="product-card">
      <div className={`product-visual product-visual--${variant}`}>
        {variant === "telemetry" && (
          <div className="product-screen product-screen--tracking">
            <span className="zone zone--outer" />
            <span className="zone zone--inner" />
            <i className="target target--one" />
            <i className="target target--two" />
            <i className="target target--three" />
          </div>
        )}
        {variant === "allocation" && (
          <div className="product-screen product-screen--allocation">
            <strong>B2 Recommended</strong>
            <span className="confidence"><i /></span>
            <small>MV Pacific Dawn</small>
            <small>95% confidence</small>
            <em>B1</em>
            <em>B3</em>
          </div>
        )}
        {variant === "analytics" && (
          <div className="product-screen product-screen--analytics">
            <span />
            <span />
            <span />
            <span />
            <i />
          </div>
        )}
      </div>
      <div>
        <h3>{title}</h3>
        <p>{description}</p>
      </div>
    </article>
  );
}

function LoginPage({ form, setForm, status, onSubmit, onBack }) {
  return (
    <main className="login-page">
      <section className="login-panel">
        <button className="login-brand" type="button" onClick={onBack} aria-label="Back to PAL Maritime landing page">
          <img className="login-brand-logo" src={palPortLogo} alt="Port Authority of Limbe logo" />
          <span>
            <strong>PAL Maritime</strong>
            <small>Command Center</small>
          </span>
        </button>

        <form className="login-form" onSubmit={onSubmit}>
          <div className="login-heading">
            <h1>Sign in to Command Center</h1>
            <p>Enter your credentials to access the maritime visibility dashboard.</p>
          </div>

          <label className="login-field">
            Username or Email
            <span>
              <UserRound size={19} />
              <input inputMode="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="Enter your ID" required />
            </span>
          </label>

          <label className="login-field">
            <span className="login-label-row"><span>Password</span><a href="#forgot-password">Forgot password?</a></span>
            <span>
              <LockKeyhole size={19} />
              <input type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="••••••••" required />
              <button type="button" aria-label="Show password"><Eye size={19} /></button>
            </span>
          </label>

          <label className="login-check">
            <input type="checkbox" />
            <span>Stay signed in</span>
          </label>

          {status && <div className={`request-status request-status--${status.kind}`}>{status.message}</div>}

          <button className="login-submit" type="submit">Sign In <LogIn size={20} /></button>

          <div className="login-help">
            <Shield size={21} />
            <span>This system requires Multi-Factor Authentication (MFA). Ensure your security token is available.</span>
          </div>
        </form>

        <footer className="login-footer">
          <span><i />System Status</span>
          <a href="#help">Help Desk</a>
          <a href="#privacy">Privacy Policy</a>
        </footer>
      </section>

      <section className="login-visual" aria-label="PAL Maritime command center overview">
        <div className="login-watermark"><Anchor size={520} /></div>
        <article className="login-visual-card">
          <div>
            <TrendingUp size={34} />
            <strong>Real-Time Visibility</strong>
          </div>
          <p>Access high-fidelity vessel tracking, berth planning, and automated alerts through our unified command interface. Secure, reliable, and optimized for global port operations.</p>
          <dl>
            <div><dt>1,284</dt><dd>Live Vessels</dd></div>
            <div><dt>99.9%</dt><dd>Uptime</dd></div>
          </dl>
        </article>
      </section>
    </main>
  );
}

function CaptainBerthingRequestPage({ form, setForm, status, onSubmit, onBack, onLogin }) {
  const [draftStatus, setDraftStatus] = useState(null);

  function handleSaveDraft() {
    localStorage.setItem(
      "palBerthingRequestDraft",
      JSON.stringify({ ...form, saved_at: new Date().toISOString() }),
    );
    setDraftStatus({ kind: "success", message: "Draft saved in this browser." });
  }

  return (
    <main className="request-page">
      <header className="request-portal-header">
        <div className="request-portal-inner">
          <button className="request-brand-button" type="button" onClick={onBack} aria-label="Back to landing page">
            <img src={palPortLogo} alt="Port Authority of Limbe logo" />
            <span><strong>PAL Maritime Visibility</strong><small>Public Berthing Portal</small></span>
          </button>
          <div className="request-support">
            <LifeBuoy size={18} />
            <span>Support: +1 (800) MARITIME</span>
          </div>
        </div>
      </header>

      <form className="request-portal" onSubmit={onSubmit}>
        <section className="request-title-block">
          <h1>Berthing Request Form</h1>
          <p>Complete the following information to submit a vessel berthing application to PAL Maritime Operations.</p>
        </section>

        <section className="request-section-card request-section-card--wide">
          <RequestSectionHeader icon={Ship} title="Vessel Information" />
          <div className="request-form-grid request-form-grid--two">
            <Input label="Vessel Name" value={form.vessel_name} onChange={(vessel_name) => setForm({ ...form, vessel_name })} placeholder="e.g., MV Pacific Star" required />
            <Input label="IMO Number" value={form.imo_number} onChange={(imo_number) => setForm({ ...form, imo_number })} placeholder="7-digit unique identifier" />
            <label>
              Vessel Type
              <select value={form.vessel_type} onChange={(event) => setForm({ ...form, vessel_type: event.target.value })} required>
                <option value="">Select Vessel Type</option>
                <option value="cargo">Cargo</option>
                <option value="tanker">Tanker</option>
                <option value="passenger">Passenger</option>
                <option value="service">Service</option>
                <option value="unknown">Other / Unknown</option>
              </select>
            </label>
            <Input label="Gross Tonnage (GT)" inputMode="decimal" value={form.gross_tonnage} onChange={(gross_tonnage) => setForm({ ...form, gross_tonnage })} placeholder="0.00 MT" />
          </div>
        </section>

        <div className="request-card-pair">
          <section className="request-section-card">
            <RequestSectionHeader icon={ClipboardList} title="Cargo Details" />
            <div className="request-form-stack">
              <label>
                Cargo Type
                <select value={form.cargo_class} onChange={(event) => setForm({ ...form, cargo_class: event.target.value })} required>
                  <option value="">Select Category</option>
                  <option value="container">Container</option>
                  <option value="bulk">Bulk Carrier</option>
                  <option value="general">General Cargo</option>
                  <option value="fuel">Fuel / Tanker</option>
                </select>
              </label>
              <Input label="Quantity (MT)" inputMode="decimal" value={form.cargo_quantity} onChange={(cargo_quantity) => setForm({ ...form, cargo_quantity })} placeholder="Enter total metric tonnage" />
              <label>
                Special Handling Requirements
                <textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} placeholder="e.g., Temperature control, hazardous containment..." />
              </label>
            </div>
          </section>

          <section className="request-section-card">
            <RequestSectionHeader icon={Clock3} title="Schedule & Arrival" />
            <div className="request-form-stack">
              <label>
                Preferred Arrival Window
                <div className="request-inline-fields">
                  <input type="datetime-local" value={form.arrival_start} onChange={(event) => setForm({ ...form, arrival_start: event.target.value, eta: event.target.value })} required />
                  <input type="datetime-local" value={form.arrival_end} onChange={(event) => setForm({ ...form, arrival_end: event.target.value })} />
                </div>
              </label>
              <Input label="Estimated Duration of Stay" inputMode="decimal" value={form.duration_hours} onChange={(duration_hours) => setForm({ ...form, duration_hours })} placeholder="24 Hours" />
              <Input label="Last Port of Call" value={form.last_port} onChange={(last_port) => setForm({ ...form, last_port })} placeholder="City, Country" />
            </div>
          </section>
        </div>

        <section className="request-section-card request-section-card--wide">
          <RequestSectionHeader icon={FileBarChart} title="Contact Information" />
          <div className="request-form-grid request-form-grid--four">
            <Input label="Company Name" value={form.company_name} onChange={(company_name) => setForm({ ...form, company_name })} placeholder="Global Shipping Ltd." />
            <Input label="Agent Name" value={form.agent_name} onChange={(agent_name) => setForm({ ...form, agent_name, captain_name: agent_name })} placeholder="Capt. John Doe" required />
            <Input label="Email" inputMode="email" value={form.email} onChange={(email) => setForm({ ...form, email, contact: email })} placeholder="agent@shipping.com" required />
            <Input label="Phone" value={form.phone} onChange={(phone) => setForm({ ...form, phone })} placeholder="+1 (555) 000-0000" />
          </div>
        </section>

        {status && <div className={`request-status request-status--${status.kind}`}>{status.message}</div>}
        {draftStatus && <div className={`request-status request-status--${draftStatus.kind}`}>{draftStatus.message}</div>}

        <div className="request-actions-bar">
          <button className="request-cancel" type="button" onClick={onBack}>Cancel</button>
          <button className="request-draft" type="button" onClick={handleSaveDraft}>Save Draft</button>
          <button type="submit"><Send size={16} />Submit Berthing Request</button>
        </div>

        <section className="request-info-row">
          <article className="request-verification-card">
            <Shield size={22} />
            <strong>Standard Verification</strong>
            <p>Requests are typically reviewed within 4 business hours by the port control office. You will receive a confirmation email once submitted.</p>
          </article>
          <article className="request-image-card">
            <div>
              <strong>World-Class Port Infrastructure</strong>
              <p>Providing seamless berthing services for the global shipping industry since 1994.</p>
            </div>
          </article>
        </section>
      </form>

      <button className="request-help-button" type="button" aria-label="Help">?</button>

      <footer className="request-footer">
        <div>
          <strong>PAL Maritime Operations</strong>
          <p>Global logistics and port management solutions. Providing reliable visibility and berthing services for maritime partners worldwide.</p>
        </div>
        <nav>
          <a href="#privacy">Privacy Policy</a>
          <a href="#terms">Terms of Service</a>
          <a href="#regulations">Port Regulations</a>
          <span>Copyright 2024 PAL Maritime Visibility. All rights reserved.</span>
        </nav>
      </footer>
    </main>
  );
}

function RequestSectionHeader({ icon: Icon, title }) {
  return (
    <header className="request-section-header">
      <Icon size={19} />
      <h2>{title}</h2>
    </header>
  );
}

function VisitTable({ visits }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Reference</th>
            <th>Vessel</th>
            <th>Status</th>
            <th>ETA</th>
            <th>Berth</th>
            <th>Harbour stay</th>
          </tr>
        </thead>
        <tbody>
          {visits.map((visit) => (
            <tr key={visit.id}>
              <td>{visit.reference}</td>
              <td>{visit.vessel_name}</td>
              <td><StatusBadge tone={statusTone(visit.status)}>{visit.status}</StatusBadge></td>
              <td>{asLocalDateTime(visit.eta)}</td>
              <td>{visit.assigned_berth_code || "Unassigned"}</td>
              <td>{minutesLabel(visit.harbour_stay_minutes)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Metric({ icon: Icon, label, value, tone = "neutral" }) {
  return (
    <article className={`metric metric--${tone}`}>
      <div><Icon size={20} /></div>
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

function Panel({ eyebrow, title, children, wide = false }) {
  return (
    <section className={wide ? "panel panel--wide" : "panel"}>
      <div className="panel-header">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h3>{title}</h3>
        </div>
      </div>
      {children}
    </section>
  );
}

function Input({ label, value, onChange, type = "text", ...props }) {
  return (
    <label>
      {label}
      <input type={type} value={value} onChange={(event) => onChange(event.target.value)} {...props} />
    </label>
  );
}
