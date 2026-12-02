// Koordinat tepat Gerbang Awal Check-In: Kantor Resort Margahayu (Google Maps)
export const MARGAHAYU_GATE_COORDS = {
  lat: -5.12579,
  lng: 105.718452,
  zoom: 18,
  name: "Kantor Resort Margahayu (Gerbang Awal)",
};

// Waypoint jalur jalan nyata dari Kantor Resort Margahayu menuju kawasan PLG Way Kambas
const RAW_MARGAHAYU_TO_PLG_WAYPOINTS: [number, number][] = [
  [-5.12579, 105.718452], // Halaman / Posko Kantor Resort Margahayu
  [-5.125935, 105.71835], // Gerbang keluar posko
  [-5.126124, 105.718646], // Jl. Taman Nasional Way Kambas (depan kantor)
  [-5.126212, 105.719118],
  [-5.126211, 105.72045],
  [-5.126211, 105.72225],
  [-5.126211, 105.724469],
  [-5.12623, 105.7268],
  [-5.126255, 105.729196],
  [-5.126293, 105.729499],
  [-5.126623, 105.731061],
  [-5.127213, 105.733874],
  [-5.127248, 105.734101],
  [-5.127248, 105.734303],
  [-5.127178, 105.734505],
  [-5.127102, 105.734627],
  [-5.126977, 105.734725],
  [-5.12535, 105.73529],
  [-5.123736, 105.73586],
  [-5.122437, 105.736274],
  [-5.121507, 105.73662],
  [-5.121325, 105.736735],
  [-5.121233, 105.736863],
  [-5.121178, 105.737018],
  [-5.121081, 105.737622],
  [-5.121104, 105.738376],
  [-5.121227, 105.739163],
  [-5.12137, 105.7404],
  [-5.121459, 105.741053],
  [-5.121491, 105.741167], // Pusat Latihan Gajah (PLG Way Kambas)
];

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Interpolasi tiap segmen agar gerakan titik GPS mulus di level zoom 18 (~12-18 meter per langkah)
function buildSmoothRoute(
  waypoints: [number, number][],
  stepMeters = 14
): [number, number][] {
  const result: [number, number][] = [waypoints[0]];
  for (let i = 0; i < waypoints.length - 1; i++) {
    const [lat1, lng1] = waypoints[i];
    const [lat2, lng2] = waypoints[i + 1];
    const dist = haversineMeters(lat1, lng1, lat2, lng2);
    const steps = Math.max(1, Math.round(dist / stepMeters));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      result.push([
        Number((lat1 + (lat2 - lat1) * t).toFixed(6)),
        Number((lng1 + (lng2 - lng1) * t).toFixed(6)),
      ]);
    }
  }
  return result;
}

export const SMOOTH_MARGAHAYU_ROUTE: [number, number][] = buildSmoothRoute(
  RAW_MARGAHAYU_TO_PLG_WAYPOINTS,
  14
);
