export interface GraphicsSettings {
  shadowsEnabled: boolean;
  drawDistanceMeters: number;
  timeScale: number; // real-time vs accelerated day/night cycle
}

export interface TimeOfDayLighting {
  hour: number;
  /** Direction of the main light: the sun, the glow after it sets, or the moon. */
  sunDirection: [number, number, number];
  /** True direction of the sun, which goes below the horizon. */
  solarDirection: [number, number, number];
  moonDirection: [number, number, number];
  sunColor: number;
  sunIntensity: number;
  ambientSkyColor: number;
  ambientGroundColor: number;
  ambientIntensity: number;
  fogNear: number;
  fogFar: number;
  windowEmissiveIntensity: number;
  /** Red, green and blue multipliers of the finished picture. */
  tint: [number, number, number];
}
