const SIM_START_HOUR = 10; // 10:00 AM
const SIM_END_HOUR = 18; // 6:00 PM
const MINUTES_PER_TICK = 5;
const TOTAL_MINUTES = (SIM_END_HOUR - SIM_START_HOUR) * 60; // 480
export const TOTAL_TICKS = TOTAL_MINUTES / MINUTES_PER_TICK; // 96

export function tickToMinutes(tick: number): number {
  return SIM_START_HOUR * 60 + tick * MINUTES_PER_TICK;
}

export function tickToTime(tick: number): string {
  const totalMinutes = tickToMinutes(tick);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHour = hours > 12 ? hours - 12 : hours === 0 ? 12 : hours;
  return `${displayHour}:${minutes.toString().padStart(2, '0')} ${period}`;
}

export function getArrivalRate(tick: number, totalVisitors: number): number {
  // Bell curve peaking at 2PM (tick 48)
  const peakTick = 48;
  const sigma = 24;
  const gaussian = Math.exp(-0.5 * ((tick - peakTick) / sigma) ** 2);
  // Also add an entry burst at opening
  const openingBurst = tick < 12 ? Math.exp(-0.5 * ((tick - 6) / 8) ** 2) * 0.4 : 0;
  const rate = gaussian + openingBurst;
  // Normalize so sum across all ticks ≈ totalVisitors
  // Pre-computed normalization factor for this distribution ≈ 62
  const normFactor = 62;
  return Math.round((rate / normFactor) * totalVisitors);
}
