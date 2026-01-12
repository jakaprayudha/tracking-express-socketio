// ======================= SOCKET ========================= //
const socket = io("http://localhost:5500");

// icon mobil / motor
const vehicleIcon = "icons/mobil.png"; // ganti icons/motor.png jika mau motor

// simpan data driver
const drivers = {};        // { driverId: feature(marker) }
const routes = {};         // { driverId: feature(lineString) }
const lastCoords = {};     // { driverId: [lng, lat] }
const lastUpdateTime = {}; // { driverId: timestamp }
const driverColors = {};   // warna unik per driver
const totalDistance = {};  // meter
const speedNow = {};       // km/h realtime

// warna random untuk garis driver
function getRandomColor() {
  return '#' + Math.floor(Math.random()*16777215).toString(16);
}

// ======================= STYLE ========================= //
function createVehicleStyleWithSpeed(rotationRad, speedText) {
  return new ol.style.Style({
    image: new ol.style.Icon({
      src: vehicleIcon,
      scale: 0.05,
      rotation: rotationRad || 0,
      rotationWithView: true,
      anchor: [0.5, 0.8]
    }),
    text: new ol.style.Text({
      text: `${speedText} km/h`,
      offsetY: -40,
      font: 'bold 14px sans-serif',
      fill: new ol.style.Fill({ color: '#fff' }),
      backgroundFill: new ol.style.Fill({ color: 'rgba(0,0,0,0.6)' }),
      padding: [3,3,3,3],
      textAlign: 'center'
    })
  });
}

function createRouteStyle(color) {
  return new ol.style.Style({
    stroke: new ol.style.Stroke({
      color,
      width: 3
    })
  });
}

// ======================= LAYERS ========================= //
const driverLayer = new ol.layer.Vector({ source: new ol.source.Vector() });
const routeLayer  = new ol.layer.Vector({ source: new ol.source.Vector() });

// ======================= MAP ========================= //
const map = new ol.Map({
  target: "map",
  layers: [
    new ol.layer.Tile({ source: new ol.source.OSM() }),
    routeLayer,
    driverLayer,
  ],
  view: new ol.View({
    center: ol.proj.fromLonLat([106.8169, -6.2005]),
    zoom: 15,
  }),
});

// ======================= MOVEMENT & ROTATION ========================= //
function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothMove(driverId, targetCoord) {
  const feature = drivers[driverId];
  const geom = feature.getGeometry();
  const current = geom.getCoordinates();

  const next = [
    lerp(current[0], targetCoord[0], 0.08),
    lerp(current[1], targetCoord[1], 0.08),
  ];

  geom.setCoordinates(next);

  if (Math.hypot(next[0]-targetCoord[0], next[1]-targetCoord[1]) > 0.05) {
    requestAnimationFrame(() => smoothMove(driverId, targetCoord));
  }
}

function getRotation(prev, next) {
  const dx = next[0] - prev[0];
  const dy = next[1] - prev[1];
  return Math.atan2(dx, dy) * -1;
}

// ======================= SPEED + DISTANCE ========================= //
function haversine(coord1, coord2) {
  const R = 6371000;
  const toRad = d => d * Math.PI/180;
  const [lon1, lat1] = coord1;
  const [lon2, lat2] = coord2;
  const dLat = toRad(lat2-lat1);
  const dLon = toRad(lon2-lon1);

  const a = Math.sin(dLat/2)**2 +
            Math.cos(toRad(lat1))*Math.cos(toRad(lat2)) *
            Math.sin(dLon/2)**2;

  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

// ======================= DRIVER PANEL (UI) ========================= //
function updateDriverInfo(driverId) {
  const speed   = speedNow[driverId] ? `${speedNow[driverId]} km/h` : "0 km/h";
  const dist    = totalDistance[driverId] ? (totalDistance[driverId]/1000).toFixed(2) + " km" : "0 km";
  const lastPos = lastCoords[driverId] ? `${lastCoords[driverId][1].toFixed(5)}, ${lastCoords[driverId][0].toFixed(5)}` : "-";

  const panel = document.getElementById("driverSummary");
  if (!panel) return;

  panel.innerHTML = `
    <b>Nama Supir:</b> ${driverId.replace("DRIVER-", "Driver ")}<br>
    <b>ID:</b> ${driverId}<br>
    <b>Kecepatan:</b> ${speed}<br>
    <b>Jarak di tempuh:</b> ${dist}<br>
    <b>Posisi terakhir:</b><br>${lastPos}
  `;
}

// ======================= UPDATE DRIVER ========================= //
function updateDriver({ driverId, lat, lng }) {
  const pos3857 = ol.proj.fromLonLat([lng, lat]);
  const posLonLat = [lng, lat];
  const now = Date.now();

  if (!driverColors[driverId]) driverColors[driverId] = getRandomColor();

  // create marker first time
  if (!drivers[driverId]) {
    const feature = new ol.Feature({ geometry: new ol.geom.Point(pos3857) });
    drivers[driverId] = feature;
    driverLayer.getSource().addFeature(feature);
    totalDistance[driverId] = 0;
  }

  // calc speed + dist
  if (lastCoords[driverId]) {
    const dist = haversine(lastCoords[driverId], posLonLat);
    const dt = (now - lastUpdateTime[driverId]) / 1000;
    const v = dist / dt;
    speedNow[driverId] = (v * 3.6).toFixed(1);
    totalDistance[driverId] += dist;
  }

  // save last
  const prevLonLat = lastCoords[driverId];
  lastCoords[driverId] = posLonLat;
  lastUpdateTime[driverId] = now;

  // draw travel line
  if (!routes[driverId]) {
    const line = new ol.Feature({ geometry: new ol.geom.LineString([pos3857]) });
    line.setStyle(createRouteStyle(driverColors[driverId]));
    routes[driverId] = line;
    routeLayer.getSource().addFeature(line);
  } else {
    routes[driverId].getGeometry().appendCoordinate(pos3857);
  }

  // update icon with speed label
  if (prevLonLat) {
    const prev3857 = ol.proj.fromLonLat(prevLonLat);
    const rot = getRotation(prev3857, pos3857);
    drivers[driverId].setStyle(
      createVehicleStyleWithSpeed(rot, speedNow[driverId] || "0")
    );
  }

  smoothMove(driverId, pos3857);
  map.getView().setCenter(pos3857);

  updateDriverInfo(driverId);
}

// ======================= DRAW ROUTE TUJUAN SEKALI ========================= //
async function drawRouteRoad(latFrom, lngFrom, latTo, lngTo) {
  const url = `https://router.project-osrm.org/route/v1/driving/${lngFrom},${latFrom};${lngTo},${latTo}?overview=full&geometries=geojson`;
  const res = await fetch(url);
  const data = await res.json();

  const coords = data.routes[0].geometry.coordinates.map(
    c => ol.proj.fromLonLat([c[0], c[1]])
  );

  const line = new ol.Feature({ geometry: new ol.geom.LineString(coords) });
  line.setStyle(new ol.style.Style({
    stroke: new ol.style.Stroke({ color: "#FF6B00", width: 4 })
  }));

  routeLayer.getSource().addFeature(line);
}

// ======================= SOCKET LISTEN ========================= //
socket.on("driver:update", (data) => {
  updateDriver(data);

  if (!window.routeDrawn) {
    window.routeDrawn = true;
    drawRouteRoad(data.lat, data.lng, -6.1754, 106.8270); // ke Monas
  }
});