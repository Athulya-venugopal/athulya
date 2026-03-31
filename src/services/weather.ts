export interface WeatherData {
  temp: number;
  description: string;
  humidity: number;
  city: string;
}

export async function getWeatherData(lat: number, lon: number): Promise<WeatherData> {
  // Using a free weather API (Open-Meteo) which doesn't require a key
  try {
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&relative_humidity_2m=true`);
    const data = await response.json();
    
    return {
      temp: data.current_weather.temperature,
      description: getWeatherDescription(data.current_weather.weathercode),
      humidity: data.relative_humidity_2m || 0,
      city: "Your Location"
    };
  } catch (error) {
    console.error("Error fetching weather:", error);
    throw error;
  }
}

function getWeatherDescription(code: number): string {
  const codes: Record<number, string> = {
    0: "Clear sky",
    1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
    45: "Fog", 48: "Depositing rime fog",
    51: "Light drizzle", 53: "Moderate drizzle", 55: "Dense drizzle",
    61: "Slight rain", 63: "Moderate rain", 65: "Heavy rain",
    71: "Slight snow fall", 73: "Moderate snow fall", 75: "Heavy snow fall",
    95: "Thunderstorm",
  };
  return codes[code] || "Unknown";
}
