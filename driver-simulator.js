import { io } from "socket.io-client";

const socket = io("http://localhost:5500");
let lat = -6.2005;
let lng = 106.8169;

setInterval(() => {
  lat += (Math.random() - 0.5) * 0.0003;
  lng += (Math.random() - 0.5) * 0.0003;

  socket.emit("driver:location", {
    driverId: "DRIVER-001",
    lat,
    lng
  });

  console.log("send:", lat, lng);
}, 2000);