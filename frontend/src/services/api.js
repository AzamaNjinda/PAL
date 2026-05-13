const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";


async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
    ...options,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.detail || "Request failed");
  }

  return response.json();
}


function list(data) {
  return Array.isArray(data) ? data : data.results ?? [];
}


export function getHealth() {
  return request("/api/health/");
}


export function getDashboard() {
  return request("/api/operations/dashboard/");
}


export function getReports() {
  return request("/api/operations/reports/");
}


export function getVessels() {
  return request("/api/operations/vessels/").then(list);
}


export function createVessel(payload) {
  return request("/api/operations/vessels/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}


export function getBerths() {
  return request("/api/operations/berths/").then(list);
}


export function createBerth(payload) {
  return request("/api/operations/berths/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}


export function getVisits() {
  return request("/api/operations/visits/").then(list);
}


export function createVisit(payload) {
  return request("/api/operations/visits/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}


export function getAllocations() {
  return request("/api/operations/allocations/").then(list);
}


export function getEvents() {
  return request("/api/operations/events/").then(list);
}


export function getAlerts() {
  return request("/api/operations/alerts/").then(list);
}


export function recommendBerths(visitId) {
  return request(`/api/operations/visits/${visitId}/recommend_berths/`, {
    method: "POST",
  });
}


export function assignBerth(visitId, berthId, source = "manual", overrideReason = "") {
  return request(`/api/operations/visits/${visitId}/assign_berth/`, {
    method: "POST",
    body: JSON.stringify({
      berth: berthId,
      source,
      override_reason: overrideReason,
    }),
  });
}


export function recordVisitEvent(visitId, eventType) {
  return request(`/api/operations/visits/${visitId}/record_event/`, {
    method: "POST",
    body: JSON.stringify({
      event_type: eventType,
    }),
  });
}


export function acknowledgeAlert(alertId) {
  return request(`/api/operations/alerts/${alertId}/acknowledge/`, {
    method: "POST",
  });
}
