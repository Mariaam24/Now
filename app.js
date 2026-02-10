const EVENT_WEIGHTS = {
  earthquake: {
    elevation: 0.1,
    floodExposure: -0.1,
    seismicVulnerability: -0.5,
    capacity: 0.3,
    distancePenalty: -0.35,
  },
  flood: {
    elevation: 0.45,
    floodExposure: -0.5,
    seismicVulnerability: -0.05,
    capacity: 0.2,
    distancePenalty: -0.3,
  },
  heavy_rain: {
    elevation: 0.35,
    floodExposure: -0.45,
    seismicVulnerability: -0.05,
    capacity: 0.25,
    distancePenalty: -0.28,
  },
};

const map = L.map("map").setView([31.7917, -7.0926], 6);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
}).addTo(map);

const resultEl = document.getElementById("result");
const cityPresetEl = document.getElementById("cityPreset");
const latEl = document.getElementById("lat");
const lngEl = document.getElementById("lng");
const eventTypeEl = document.getElementById("eventType");
const findSafeBtn = document.getElementById("findSafeBtn");

let safePoints = [];
let userMarker;
let routeLine;

cityPresetEl.addEventListener("change", () => {
  if (!cityPresetEl.value) return;
  const [lat, lng] = cityPresetEl.value.split(",").map(Number);
  latEl.value = lat;
  lngEl.value = lng;
});

function normalize(value, min, max) {
  if (max - min === 0) return 0;
  return (value - min) / (max - min);
}

function haversineDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function directionFromTo(lat1, lng1, lat2, lng2) {
  const dLat = lat2 - lat1;
  const dLng = lng2 - lng1;
  const vertical = dLat > 0 ? "nord" : "sud";
  const horizontal = dLng > 0 ? "est" : "ouest";

  if (Math.abs(dLat) < 0.1) return horizontal;
  if (Math.abs(dLng) < 0.1) return vertical;
  return `${vertical}-${horizontal}`;
}

function computeAIScore(point, user, eventType, ranges) {
  const weights = EVENT_WEIGHTS[eventType];
  const distance = haversineDistanceKm(user.lat, user.lng, point.lat, point.lng);

  const elevationN = normalize(point.elevation, ranges.minElevation, ranges.maxElevation);
  const floodN = normalize(point.floodExposure, ranges.minFlood, ranges.maxFlood);
  const seismicN = normalize(point.seismicVulnerability, ranges.minSeismic, ranges.maxSeismic);
  const capacityN = normalize(point.capacity, ranges.minCapacity, ranges.maxCapacity);
  const distanceN = normalize(distance, 0, 650);

  const rawScore =
    weights.elevation * elevationN +
    weights.floodExposure * floodN +
    weights.seismicVulnerability * seismicN +
    weights.capacity * capacityN +
    weights.distancePenalty * distanceN;

  const score = Math.max(0, Math.min(1, (rawScore + 0.5) / 1.4));

  return {
    score,
    distance,
  };
}

function renderRecommendation(best, eventType, user) {
  const speedKmH = eventType === "earthquake" ? 35 : 30;
  const durationMin = Math.round((best.distance / speedKmH) * 60);
  const direction = directionFromTo(user.lat, user.lng, best.point.lat, best.point.lng);

  resultEl.innerHTML = `
    <p><span class="badge">Confiance IA: ${(best.score * 100).toFixed(1)}%</span></p>
    <h3>${best.point.name}</h3>
    <p><strong>Région:</strong> ${best.point.region} — <strong>Ville:</strong> ${best.point.city}</p>
    <p><strong>Distance estimée:</strong> ${best.distance.toFixed(1)} km</p>
    <p><strong>Temps estimé:</strong> ${durationMin} min</p>
    <p><strong>Chemin recommandé:</strong> diriger vers le ${direction}, puis suivre ${best.point.roads.join(" puis ")} jusqu'au centre.</p>
    <p style="font-size:0.9rem;opacity:0.9;">Moteur IA local: modèle de scoring multi-critères (distance, altitude, exposition aux crues, vulnérabilité sismique, capacité).</p>
  `;

  if (userMarker) map.removeLayer(userMarker);
  if (routeLine) map.removeLayer(routeLine);

  userMarker = L.marker([user.lat, user.lng]).addTo(map).bindPopup("Votre position");
  routeLine = L.polyline(
    [
      [user.lat, user.lng],
      [best.point.lat, best.point.lng],
    ],
    { color: "#22c55e", weight: 4, dashArray: "6 8" }
  ).addTo(map);

  map.fitBounds(routeLine.getBounds(), { padding: [40, 40] });
}

function recommendSafePoint() {
  const lat = Number(latEl.value);
  const lng = Number(lngEl.value);
  const eventType = eventTypeEl.value;

  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    resultEl.textContent = "Veuillez saisir des coordonnées valides au Maroc.";
    return;
  }

  const user = { lat, lng };
  const ranges = {
    minElevation: Math.min(...safePoints.map((p) => p.elevation)),
    maxElevation: Math.max(...safePoints.map((p) => p.elevation)),
    minFlood: Math.min(...safePoints.map((p) => p.floodExposure)),
    maxFlood: Math.max(...safePoints.map((p) => p.floodExposure)),
    minSeismic: Math.min(...safePoints.map((p) => p.seismicVulnerability)),
    maxSeismic: Math.max(...safePoints.map((p) => p.seismicVulnerability)),
    minCapacity: Math.min(...safePoints.map((p) => p.capacity)),
    maxCapacity: Math.max(...safePoints.map((p) => p.capacity)),
  };

  const scored = safePoints.map((point) => {
    const { score, distance } = computeAIScore(point, user, eventType, ranges);
    return { point, score, distance };
  });

  scored.sort((a, b) => b.score - a.score);
  const best = scored[0];

  renderRecommendation(best, eventType, user);
}

async function bootstrap() {
  const response = await fetch("./data/morocco_safe_points.json");
  safePoints = await response.json();

  safePoints.forEach((point) => {
    L.marker([point.lat, point.lng])
      .addTo(map)
      .bindPopup(`<strong>${point.name}</strong><br>${point.city} (${point.region})`);
  });

  findSafeBtn.addEventListener("click", recommendSafePoint);
}

bootstrap();
