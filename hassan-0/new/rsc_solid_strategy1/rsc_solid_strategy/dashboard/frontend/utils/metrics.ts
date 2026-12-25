import { api } from '@/lib/api';

interface MetricItem {
  event: string;
  latency_ms: number;
  path: string;
  details?: Record<string, any>;
}

let metricsQueue: MetricItem[] = [];
let flushTimeout: any = null;

export function trackClientMetric(event: string, latencyMs: number, details?: Record<string, any>) {
  if (typeof window === 'undefined') return;
  
  const path = window.location.pathname;
  metricsQueue.push({ event, latency_ms: latencyMs, path, details });
  
  if (!flushTimeout) {
    flushTimeout = setTimeout(flushMetrics, 5000);
  }
}

async function flushMetrics() {
  flushTimeout = null;
  if (metricsQueue.length === 0) return;
  
  const payload = [...metricsQueue];
  metricsQueue = [];
  
  try {
    await api.post('/api/v1/admin/client-metrics', payload);
  } catch (err) {
    // Fail silently in production
    console.debug('[Metrics] Failed to flush metrics:', err);
  }
}

export function trackPageLoad() {
  if (typeof window === 'undefined') return;
  
  const runTrack = () => {
    const perf = window.performance;
    if (perf) {
      // Use modern Navigation Timing API if available
      const navEntries = perf.getEntriesByType('navigation');
      if (navEntries.length > 0) {
        const nav = navEntries[0] as PerformanceNavigationTiming;
        const loadTime = nav.loadEventEnd - nav.startTime;
        if (loadTime > 0) {
          trackClientMetric('page_load', loadTime, { type: nav.type });
        }
      } else if (perf.timing) {
        // Fallback for older browsers
        const loadTime = perf.timing.loadEventEnd - perf.timing.navigationStart;
        if (loadTime > 0) {
          trackClientMetric('page_load', loadTime);
        }
      }
    }
  };

  if (document.readyState === 'complete') {
    runTrack();
  } else {
    window.addEventListener('load', () => {
      // Delay slightly to ensure loadEventEnd is populated
      setTimeout(runTrack, 100);
    });
  }
}
