// [name, county, latitude, longitude, approximate road km to Nairobi]
// Distances are estimates. Every county has at least one town.
export const towns = [
  ["Nairobi", "Nairobi", -1.286, 36.817, 0],
  ["Mombasa", "Mombasa", -4.05, 39.67, 485],
  ["Kwale", "Kwale", -4.17, 39.45, 515],
  ["Kilifi", "Kilifi", -3.63, 39.85, 540],
  ["Malindi", "Kilifi", -3.22, 40.12, 600],
  ["Hola", "Tana River", -1.5, 40.03, 510],
  ["Lamu (Mokowe)", "Lamu", -2.23, 40.85, 690],
  ["Voi", "Taita Taveta", -3.39, 38.56, 330],
  ["Wundanyi", "Taita Taveta", -3.4, 38.36, 370],
  ["Taveta", "Taita Taveta", -3.4, 37.68, 400],
  ["Garissa", "Garissa", -0.45, 39.64, 365],
  ["Wajir", "Wajir", 1.75, 40.06, 690],
  ["Mandera", "Mandera", 3.94, 41.86, 1080],
  ["Marsabit", "Marsabit", 2.33, 37.99, 530],
  ["Moyale", "Marsabit", 3.52, 39.05, 780],
  ["Isiolo", "Isiolo", 0.35, 37.58, 285],
  ["Meru", "Meru", 0.05, 37.65, 230],
  ["Chuka", "Tharaka Nithi", -0.33, 37.65, 185],
  ["Embu", "Embu", -0.53, 37.45, 130],
  ["Kitui", "Kitui", -1.37, 38.01, 170],
  ["Mwingi", "Kitui", -0.93, 38.06, 175],
  ["Machakos", "Machakos", -1.52, 37.26, 65],
  ["Wote", "Makueni", -1.78, 37.63, 130],
  ["Kibwezi", "Makueni", -2.41, 37.97, 195],
  ["Ol Kalou", "Nyandarua", -0.27, 36.38, 150],
  ["Nyeri", "Nyeri", -0.42, 36.95, 150],
  ["Kerugoya", "Kirinyaga", -0.5, 37.28, 125],
  ["Murang'a", "Murang'a", -0.72, 37.15, 85],
  ["Thika", "Kiambu", -1.03, 37.07, 45],
  ["Kiambu", "Kiambu", -1.17, 36.83, 16],
  ["Lodwar", "Turkana", 3.12, 35.6, 690],
  ["Kapenguria", "West Pokot", 1.24, 35.11, 420],
  ["Maralal", "Samburu", 1.1, 36.7, 340],
  ["Kitale", "Trans Nzoia", 1.02, 35.0, 380],
  ["Eldoret", "Uasin Gishu", 0.52, 35.27, 310],
  ["Iten", "Elgeyo Marakwet", 0.67, 35.51, 345],
  ["Kapsabet", "Nandi", 0.2, 35.1, 310],
  ["Kabarnet", "Baringo", 0.49, 35.74, 285],
  ["Nanyuki", "Laikipia", 0.01, 37.07, 195],
  ["Rumuruti", "Laikipia", 0.27, 36.54, 235],
  ["Nakuru", "Nakuru", -0.3, 36.07, 160],
  ["Naivasha", "Nakuru", -0.72, 36.43, 90],
  ["Narok", "Narok", -1.08, 35.87, 145],
  ["Kajiado", "Kajiado", -1.85, 36.78, 80],
  ["Namanga", "Kajiado", -2.55, 36.79, 165],
  ["Kericho", "Kericho", -0.37, 35.28, 265],
  ["Bomet", "Bomet", -0.78, 35.34, 235],
  ["Kakamega", "Kakamega", 0.28, 34.75, 370],
  ["Mbale", "Vihiga", 0.08, 34.72, 350],
  ["Bungoma", "Bungoma", 0.57, 34.56, 405],
  ["Busia", "Busia", 0.46, 34.11, 455],
  ["Malaba", "Busia", 0.64, 34.27, 440],
  ["Siaya", "Siaya", 0.06, 34.29, 415],
  ["Bondo", "Siaya", -0.24, 34.27, 410],
  ["Kisumu", "Kisumu", -0.09, 34.77, 345],
  ["Homa Bay", "Homa Bay", -0.53, 34.46, 370],
  ["Migori", "Migori", -1.06, 34.47, 370],
  ["Kisii", "Kisii", -0.68, 34.77, 305],
  ["Nyamira", "Nyamira", -0.57, 34.93, 310],
];

// Sample timetable and fares, for use until the real ones are entered.
export function sampleDepartures(km) {
  const times =
    km < 200
      ? [["06:00", "standard"], ["09:00", "executive"], ["13:00", "standard"], ["16:30", "standard"]]
      : km < 450
        ? [["07:00", "standard"], ["10:00", "executive"], ["21:00", "standard"]]
        : [["06:30", "standard"], ["19:00", "executive"]];
  const base = Math.max(100, Math.round((km * 3.2) / 50) * 50);
  return times.map(([time, busClass]) => ({
    time,
    busClass,
    fare: busClass === "executive" ? Math.round((base * 1.4) / 50) * 50 : base,
  }));
}

/** Approximate road distance between two towns, for the sample timetable. */
export function roadKm([, , lat1, lng1, km1], [, , lat2, lng2, km2]) {
  if (!km1 || !km2) return km1 + km2;
  const rad = Math.PI / 180;
  const h = Math.sin(((lat2 - lat1) * rad) / 2) ** 2
    + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
  const straight = 2 * 6371 * Math.asin(Math.sqrt(h));
  // Roads are longer than a straight line, but never longer than going through Nairobi.
  return Math.min(Math.max(10, Math.round((straight * 1.3) / 5) * 5), km1 + km2);
}

export const durationMin = (km) => Math.max(30, Math.round((km / 55) * 4) * 15);
export const slugify = (name) => name.toLowerCase().replace(/'/g, "").replace(/[^a-z]+/g, "-").replace(/-$/, "");
