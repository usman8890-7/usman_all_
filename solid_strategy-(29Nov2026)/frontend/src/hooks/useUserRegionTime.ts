import { useState, useEffect, useCallback, useRef } from 'react';

export interface UserRegionState {
  timeZone: string;
  utcBadge: string;
  country: string;
  countryCode: string;
  city: string;
  regionName: string;
  locationLabel: string;
  formatDateInRegion: (isoStringOrTimestamp: string | number) => string;
  formatFullDateTimeInRegion: (isoStringOrTimestamp: string | number) => string;
  formatDurationInRegion: (startMs: number | string) => string;
  formatClosedDuration: (startMs?: number | string, endMs?: number | string, fallback?: string) => string;
}

// Calculate exact UTC Offset string (e.g. "UTC+5", "UTC-4", "UTC+1") for any given IANA timezone
function computeUtcOffset(ianaTimezone: string): string {
  try {
    const now = new Date();
    const utcDateStr = now.toLocaleString('en-US', { timeZone: 'UTC' });
    const tzDateStr = now.toLocaleString('en-US', { timeZone: ianaTimezone });
    const diffMs = new Date(tzDateStr).getTime() - new Date(utcDateStr).getTime();
    const diffHours = Math.round(diffMs / 3600000);
    const sign = diffHours >= 0 ? '+' : '-';
    return `UTC${sign}${Math.abs(diffHours)}`;
  } catch {
    const offsetMin = -new Date().getTimezoneOffset();
    const hours = Math.floor(Math.abs(offsetMin) / 60);
    const sign = offsetMin >= 0 ? '+' : '-';
    return `UTC${sign}${hours}`;
  }
}

// Extract fallback city/region from IANA timezone string (e.g. "Asia/Karachi" -> "Karachi")
function getFallbackCityFromTz(tz: string): { city: string; region: string } {
  try {
    const parts = tz.split('/');
    if (parts.length >= 2) {
      const city = parts[parts.length - 1].replace(/_/g, ' ');
      const region = parts[0].replace(/_/g, ' ');
      return { city, region };
    }
  } catch {
    // fallback
  }
  return { city: 'Local Region', region: 'Global' };
}

const CLOUDFLARE_COUNTRY_MAP: Record<string, { country: string; city: string; timezone: string }> = {
  US: { country: 'United States', city: 'New York', timezone: 'America/New_York' },
  GB: { country: 'United Kingdom', city: 'London', timezone: 'Europe/London' },
  DE: { country: 'Germany', city: 'Frankfurt', timezone: 'Europe/Berlin' },
  NL: { country: 'Netherlands', city: 'Amsterdam', timezone: 'Europe/Amsterdam' },
  FR: { country: 'France', city: 'Paris', timezone: 'Europe/Paris' },
  CA: { country: 'Canada', city: 'Toronto', timezone: 'America/Toronto' },
  SG: { country: 'Singapore', city: 'Singapore', timezone: 'Asia/Singapore' },
  AE: { country: 'United Arab Emirates', city: 'Dubai', timezone: 'Asia/Dubai' },
  JP: { country: 'Japan', city: 'Tokyo', timezone: 'Asia/Tokyo' },
  AU: { country: 'Australia', city: 'Sydney', timezone: 'Australia/Sydney' },
  CH: { country: 'Switzerland', city: 'Zurich', timezone: 'Europe/Zurich' },
  SE: { country: 'Sweden', city: 'Stockholm', timezone: 'Europe/Stockholm' },
  IN: { country: 'India', city: 'Mumbai', timezone: 'Asia/Kolkata' },
  PK: { country: 'Pakistan', city: 'Lahore', timezone: 'Asia/Karachi' },
  TR: { country: 'Turkey', city: 'Istanbul', timezone: 'Europe/Istanbul' },
  BR: { country: 'Brazil', city: 'Sao Paulo', timezone: 'America/Sao_Paulo' },
  HK: { country: 'Hong Kong', city: 'Hong Kong', timezone: 'Asia/Hong_Kong' },
  KR: { country: 'South Korea', city: 'Seoul', timezone: 'Asia/Seoul' },
  ES: { country: 'Spain', city: 'Madrid', timezone: 'Europe/Madrid' },
  IT: { country: 'Italy', city: 'Rome', timezone: 'Europe/Rome' },
  RU: { country: 'Russia', city: 'Moscow', timezone: 'Europe/Moscow' },
};

export function useUserRegionTime(): UserRegionState {
  const initialTz = typeof Intl !== 'undefined' ? (Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC') : 'UTC';
  const initialOffset = computeUtcOffset(initialTz);
  const initialFallback = getFallbackCityFromTz(initialTz);

  const [timeZone, setTimeZone] = useState<string>(initialTz);
  const [utcBadge, setUtcBadge] = useState<string>(initialOffset);
  const [country, setCountry] = useState<string>('');
  const [countryCode, setCountryCode] = useState<string>('');
  const [city, setCity] = useState<string>(initialFallback.city);
  const [regionName, setRegionName] = useState<string>(initialFallback.region);
  const [locationLabel, setLocationLabel] = useState<string>(`${initialOffset} • ${initialFallback.city}`);

  const isFetchingRef = useRef<boolean>(false);

  // 1. Ultra-Fast Concurrent Real-Time IP / VPN Geolocation Sniffer
  const checkRealTimeGeo = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    try {
      const ts = Date.now();

      // Provider 1: Cloudflare Global CDN Trace (Routes 100% through all browser extension VPNs)
      const fetchCloudflareTrace = async () => {
        const res = await fetch(`https://www.cloudflare.com/cdn-cgi/trace?t=${ts}`, {
          cache: 'no-store',
          signal: AbortSignal.timeout(2000),
        });
        if (!res.ok) throw new Error('cloudflare trace failed');
        const text = await res.text();
        const lines = text.split('\n');
        let loc = '';
        let ip = '';
        for (const line of lines) {
          if (line.startsWith('loc=')) loc = line.split('=')[1].trim();
          if (line.startsWith('ip=')) ip = line.split('=')[1].trim();
        }
        if (!loc) throw new Error('loc missing');
        const meta = CLOUDFLARE_COUNTRY_MAP[loc.toUpperCase()] || { country: loc, city: loc, timezone: 'UTC' };
        return {
          ip,
          country: meta.country,
          country_code: loc,
          city: meta.city,
          region: meta.country,
          timezone: meta.timezone,
        };
      };

      // Provider 2: ipwho.is (Fast, real-time VPN IP detection with cache-busting)
      const fetchIpWho = async () => {
        const res = await fetch(`https://ipwho.is/?fields=ip,success,country,country_code,city,region,timezone&t=${ts}`, {
          cache: 'no-store',
          signal: AbortSignal.timeout(2000),
        });
        if (!res.ok) throw new Error('ipwho failed');
        const d = await res.json();
        if (!d || d.success === false || (!d.country && !d.timezone?.id)) throw new Error('ipwho invalid');
        return {
          ip: d.ip,
          country: d.country,
          country_code: d.country_code,
          city: d.city,
          region: d.region,
          timezone: d.timezone?.id || d.timezone,
        };
      };

      // Provider 3: freeipapi.com (Fast secondary fallback)
      const fetchFreeIpApi = async () => {
        const res = await fetch(`https://freeipapi.com/api/json?t=${ts}`, {
          cache: 'no-store',
          signal: AbortSignal.timeout(2000),
        });
        if (!res.ok) throw new Error('freeipapi failed');
        const d = await res.json();
        if (!d || !d.countryName) throw new Error('freeipapi invalid');
        return {
          ip: d.ipAddress,
          country: d.countryName,
          country_code: d.countryCode,
          city: d.cityName,
          region: d.regionName,
          timezone: d.timeZone,
        };
      };

      // Provider 4: geojs.io (Ultra-fast global VPN detection)
      const fetchGeoJs = async () => {
        const res = await fetch(`https://get.geojs.io/v1/ip/geo.json?t=${ts}`, {
          cache: 'no-store',
          signal: AbortSignal.timeout(2000),
        });
        if (!res.ok) throw new Error('geojs failed');
        const d = await res.json();
        if (!d || (!d.country && !d.timezone)) throw new Error('geojs invalid');
        return {
          ip: d.ip,
          country: d.country,
          country_code: d.country_code,
          city: d.city,
          region: d.region,
          timezone: d.timezone,
        };
      };

      const data: any = await Promise.any([fetchCloudflareTrace(), fetchIpWho(), fetchFreeIpApi(), fetchGeoJs()]).catch(() => null);

      if (data && (data.country || data.timezone)) {
        const resolvedTz = data.timezone || initialTz;
        const resolvedCountry = data.country || '';
        const resolvedCountryCode = data.country_code || '';
        const resolvedCity = data.city || '';
        const resolvedRegion = data.region || '';
        const badge = computeUtcOffset(resolvedTz);

        setTimeZone(resolvedTz);
        setUtcBadge(badge);
        setCountry(resolvedCountry);
        setCountryCode(resolvedCountryCode);
        setCity(resolvedCity);
        setRegionName(resolvedRegion);

        // Clean formatted institutional badge: e.g. "UTC+5 • Lahore, Pakistan" or "UTC-4 • New York, United States"
        const cleanLocation = `${badge} • ${resolvedCity ? `${resolvedCity}, ` : ''}${resolvedCountry || resolvedCountryCode || initialFallback.city}`;

        // Anti-Fluctuation Check: Only update state if values actually changed
        setLocationLabel((prev) => (prev !== cleanLocation ? cleanLocation : prev));
        setTimeZone((prev) => (prev !== resolvedTz ? resolvedTz : prev));
        setUtcBadge((prev) => (prev !== badge ? badge : prev));
        setCountry((prev) => (prev !== resolvedCountry ? resolvedCountry : prev));
        setCountryCode((prev) => (prev !== resolvedCountryCode ? resolvedCountryCode : prev));
        setCity((prev) => (prev !== resolvedCity ? resolvedCity : prev));
        setRegionName((prev) => (prev !== resolvedRegion ? resolvedRegion : prev));
      }
    } catch {
      // Retain the robust browser IANA timezone
    } finally {
      isFetchingRef.current = false;
    }
  }, [initialTz, initialFallback.city]);

  useEffect(() => {
    // Initial immediate fetch on mount
    checkRealTimeGeo();

    // Professional 5-second calm background interval to avoid network jitter & fluctuations
    const interval = setInterval(() => {
      checkRealTimeGeo();
    }, 5000);

    // Calm trigger on tab visibility change or network status change (throttled)
    let throttleTimer: ReturnType<typeof setTimeout> | null = null;
    const handleCalmTrigger = () => {
      if (throttleTimer) return;
      throttleTimer = setTimeout(() => {
        throttleTimer = null;
        checkRealTimeGeo();
      }, 1000);
    };

    window.addEventListener('online', handleCalmTrigger);
    document.addEventListener('visibilitychange', handleCalmTrigger);

    return () => {
      clearInterval(interval);
      if (throttleTimer) clearTimeout(throttleTimer);
      window.removeEventListener('online', handleCalmTrigger);
      document.removeEventListener('visibilitychange', handleCalmTrigger);
    };
  }, [checkRealTimeGeo]);

  // 2. Localized Date Formatting for Trade Entry/Exit Timestamps (Strictly Bound to Detected VPN/Region Timezone)
  const formatDateInRegion = useCallback((isoStringOrTimestamp: string | number) => {
    try {
      const d = new Date(isoStringOrTimestamp);
      if (isNaN(d.getTime())) return String(isoStringOrTimestamp);
      return d.toLocaleString('en-US', {
        timeZone: timeZone || 'UTC',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      return String(isoStringOrTimestamp);
    }
  }, [timeZone]);

  const formatFullDateTimeInRegion = useCallback((isoStringOrTimestamp: string | number) => {
    try {
      const d = new Date(isoStringOrTimestamp);
      if (isNaN(d.getTime())) return String(isoStringOrTimestamp);
      return d.toLocaleString('en-US', {
        timeZone: timeZone || 'UTC',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      return String(isoStringOrTimestamp);
    }
  }, [timeZone]);

  // 3. Dynamic Elapsed Time for Live Open Signals (Permanently Bound to Authentic Entry Timestamps)
  const formatDurationInRegion = useCallback((startMs: number | string) => {
    try {
      const start = typeof startMs === 'string' ? new Date(startMs).getTime() : Number(startMs);
      if (isNaN(start) || start <= 0) return 'Just now';
      const now = Date.now();
      if (now <= start) {
        return 'Just now';
      }
      const diffSec = Math.max(0, Math.floor((now - start) / 1000));
      const days = Math.floor(diffSec / 86400);
      const hours = Math.floor((diffSec % 86400) / 3600);
      const mins = Math.floor((diffSec % 3600) / 60);

      if (days > 0) return `${days}d ${hours}h`;
      if (hours > 0) return `${hours}h ${mins}m`;
      if (mins > 0) return `${mins}m`;
      return 'Just now';
    } catch {
      return 'Just now';
    }
  }, []);

  // 4. Dynamic Real-Time Calculated Lifespan for Resolved Trades
  const formatClosedDuration = useCallback((startMs?: number | string, endMs?: number | string, fallback?: string) => {
    try {
      if (fallback && (fallback.endsWith('h') || fallback.endsWith('d') || fallback.includes(' '))) {
        return fallback;
      }
      if (!startMs || !endMs) return fallback || '2h';
      const start = typeof startMs === 'string' ? new Date(startMs).getTime() : Number(startMs);
      const end = typeof endMs === 'string' ? new Date(endMs).getTime() : Number(endMs);
      if (isNaN(start) || isNaN(end) || end <= start) return fallback || '2h';
      const diffSec = Math.max(0, Math.floor((end - start) / 1000));
      const totalHours = Math.round(diffSec / 3600);
      const days = Math.floor(totalHours / 24);
      const remHours = totalHours % 24;

      if (days > 0) {
        return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
      }
      return `${Math.max(1, totalHours)}h`;
    } catch {
      return fallback || '2h';
    }
  }, []);

  return {
    timeZone,
    utcBadge,
    country,
    countryCode,
    city,
    regionName,
    locationLabel,
    formatDateInRegion,
    formatFullDateTimeInRegion,
    formatDurationInRegion,
    formatClosedDuration,
  };
}
