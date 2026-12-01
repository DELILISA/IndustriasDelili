/**
 * Utility functions for date and time in Panama (America/Panama timezone: UTC-5)
 */

export function getPanamaToday(): string {
  // Returns 'YYYY-MM-DD' formatted strictly in America/Panama timezone
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Panama',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    // Robust fallback for environments without IANA timezone support
    const now = new Date();
    const panamaOffset = -5 * 60; // Panama is UTC-5
    const localOffset = now.getTimezoneOffset();
    const panamaTime = new Date(now.getTime() + (localOffset - panamaOffset) * 60000);
    const y = panamaTime.getFullYear();
    const m = String(panamaTime.getMonth() + 1).padStart(2, '0');
    const d = String(panamaTime.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}
