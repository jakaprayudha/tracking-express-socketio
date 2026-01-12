import { io } from "socket.io-client";

// Posisi awal → tujuan (Monas)
const START = { lat: -6.2005, lng: 106.8169 };
const END   = { lat: -6.1754, lng: 106.8270 };

const socket = io("http://localhost:5500");

// ambil polyline rute
async function getRoute() {
  const url = `https://router.project-osrm.org/route/v1/driving/${START.lng},${START.lat};${END.lng},${END.lat}?overview=full&geometries=geojson`;
  const res = await fetch(url);
  const data = await res.json();
  return data.routes[0].geometry.coordinates; // [ [lng,lat], ... ]
}

async function startDriving() {
  const route = await getRoute();
  let index = 0;
  const driverId = "DRIVER-001";

  console.log("Total titik rute:", route.length);

  setInterval(() => {

    // sampai → balik arah
    if (index >= route.length) {
      console.log("Sampai tujuan — balik arah");
      route.reverse();
      index = 0;
    }

    const [lng, lat] = route[index];

    socket.emit("driver:location", { driverId, lat, lng });
    console.log("send:", index, lat, lng);

    index++;

  }, 200); // update rapat = smooth
}

startDriving();