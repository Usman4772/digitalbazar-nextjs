/** Map centers for Pakistan cities used on the registration picker. */
export const PAKISTAN_CENTER = { lat: 30.3753, lng: 69.3451, zoom: 6 };

const CITY_CENTERS: Record<string, { lat: number; lng: number }> = {
  Abbottabad: { lat: 34.1688, lng: 73.2215 },
  Attock: { lat: 33.7667, lng: 72.3667 },
  Bahawalpur: { lat: 29.3956, lng: 71.6836 },
  Bannu: { lat: 32.9855, lng: 70.6027 },
  Chakwal: { lat: 32.9328, lng: 72.863 },
  "Dera Ghazi Khan": { lat: 30.0561, lng: 70.6348 },
  "Dera Ismail Khan": { lat: 31.8315, lng: 70.9017 },
  Dina: { lat: 33.0284, lng: 73.598 },
  Faisalabad: { lat: 31.4504, lng: 73.135 },
  Gujranwala: { lat: 32.1877, lng: 74.1945 },
  Gujrat: { lat: 32.5731, lng: 74.0789 },
  Gwadar: { lat: 25.1264, lng: 62.3225 },
  Hyderabad: { lat: 25.396, lng: 68.3578 },
  Islamabad: { lat: 33.6844, lng: 73.0479 },
  Jhang: { lat: 31.2781, lng: 72.3317 },
  Jhelum: { lat: 32.9425, lng: 73.7257 },
  Karachi: { lat: 24.8607, lng: 67.0011 },
  Kasur: { lat: 31.1167, lng: 74.45 },
  Kharian: { lat: 32.811, lng: 73.877 },
  Kohat: { lat: 33.5889, lng: 71.4422 },
  Lahore: { lat: 31.5204, lng: 74.3587 },
  Larkana: { lat: 27.559, lng: 68.212 },
  "Mandi Bahauddin": { lat: 32.586, lng: 73.492 },
  Mansehra: { lat: 34.3308, lng: 73.1968 },
  Mardan: { lat: 34.1988, lng: 72.0231 },
  Multan: { lat: 30.1575, lng: 71.5249 },
  Murree: { lat: 33.907, lng: 73.394 },
  Muzaffarabad: { lat: 34.3597, lng: 73.4711 },
  "Nawabshah": { lat: 26.2442, lng: 68.41 },
  Okara: { lat: 30.8081, lng: 73.4458 },
  Peshawar: { lat: 34.0151, lng: 71.5249 },
  Quetta: { lat: 30.1798, lng: 66.975 },
  "Rahim Yar Khan": { lat: 28.4212, lng: 70.2989 },
  Rawalpindi: { lat: 33.5651, lng: 73.0169 },
  Sahiwal: { lat: 30.671, lng: 73.106 },
  Sargodha: { lat: 32.0836, lng: 72.6711 },
  Sheikhupura: { lat: 31.7131, lng: 73.9783 },
  Sialkot: { lat: 32.4945, lng: 74.5229 },
  Skardu: { lat: 35.2971, lng: 75.6333 },
  Sohawa: { lat: 33.129, lng: 73.4204 },
  Sukkur: { lat: 27.7052, lng: 68.8574 },
  Taxila: { lat: 33.7463, lng: 72.8397 },
  "Wah Cantonment": { lat: 33.7715, lng: 72.7511 },
  Wazirabad: { lat: 32.4432, lng: 74.12 },
};

export function getCityCenter(city?: string) {
  if (!city) return PAKISTAN_CENTER;
  const match = CITY_CENTERS[city];
  if (match) return { ...match, zoom: 13 };
  const key = Object.keys(CITY_CENTERS).find(
    (name) => name.toLowerCase() === city.trim().toLowerCase(),
  );
  if (key) return { ...CITY_CENTERS[key], zoom: 13 };
  return PAKISTAN_CENTER;
}
