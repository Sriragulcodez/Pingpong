import { performance } from 'node:perf_hooks';
import Website from '../models/Website.js';
import MonitoringCheck from '../models/MonitoringCheck.js';
import { validateSafeUrl } from './urlSecurityService.js';

const REQUEST_TIMEOUT_MS = 8000; // 8 seconds max before marking DOWN
const SLOW_THRESHOLD_MS = 2000; // Over 2000ms is classified as SLOW
const MAX_REDIRECTS = 5;

/**
 * Fetches a URL while following redirects manually and re-validating
 * every redirect target against SSRF rules.
 */
const safeFetchWithRedirects = async (initialUrl) => {
  let currentUrl = await validateSafeUrl(initialUrl);
  let redirectCount = 0;

  while (redirectCount <= MAX_REDIRECTS) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    let response;
    try {
      response = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'PingPong-Monitor/1.0',
          Accept: 'text/html,application/json,*/*',
        },
      });
    } finally {
      clearTimeout(timeoutId);
    }

    // Handle HTTP 3xx redirects safely
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        return response;
      }

      redirectCount += 1;
      if (redirectCount > MAX_REDIRECTS) {
        throw new Error(`Too many redirects (exceeded ${MAX_REDIRECTS}).`);
      }

      const nextUrl = new URL(location, currentUrl).toString();
      currentUrl = await validateSafeUrl(nextUrl);
      continue;
    }

    return response;
  }

  throw new Error('Redirect limit exceeded.');
};

/**
 * Executes a single monitoring check for a Website document,
 * records a MonitoringCheck entry, and updates the Website's live metrics.
 */
export const checkSingleWebsite = async (website) => {
  const startTime = performance.now();

  let status = 'DOWN';
  let statusCode = null;
  let errorDetails = null;

  try {
    const response = await safeFetchWithRedirects(website.url);
    statusCode = response.status;

    // Cancel body download immediately since we only need status and response latency
    if (response.body) {
      await response.body.cancel().catch(() => {});
    }

    const elapsedMs = Math.max(1, Math.round(performance.now() - startTime));

    if (statusCode >= 200 && statusCode < 400) {
      status = elapsedMs > SLOW_THRESHOLD_MS ? 'SLOW' : 'UP';
    } else {
      status = 'DOWN';
      errorDetails = `HTTP ${statusCode} (${response.statusText || 'Error response'})`;
    }

    return await persistCheckResult(website, {
      status,
      responseTime: elapsedMs,
      statusCode,
      errorDetails,
    });
  } catch (error) {
    const elapsedMs = Math.max(1, Math.round(performance.now() - startTime));

    if (error.name === 'AbortError') {
      errorDetails = `Request timed out after ${REQUEST_TIMEOUT_MS}ms`;
    } else {
      errorDetails = error.message || 'Connection failed';
    }

    return await persistCheckResult(website, {
      status: 'DOWN',
      responseTime: elapsedMs,
      statusCode: null,
      errorDetails,
    });
  }
};

const persistCheckResult = async (website, result) => {
  const checkedAt = new Date();

  const checkRecord = await MonitoringCheck.create({
    website: website._id,
    user: website.user,
    status: result.status,
    responseTime: result.responseTime,
    statusCode: result.statusCode,
    errorDetails: result.errorDetails,
    checkedAt,
  });

  // Both UP and SLOW mean the website responded successfully
  const isAvailable = result.status === 'UP' || result.status === 'SLOW';
  const totalChecks = (website.totalChecks || 0) + 1;
  const successfulChecks = (website.successfulChecks || 0) + (isAvailable ? 1 : 0);
  const uptimePercentage = Number(((successfulChecks / totalChecks) * 100).toFixed(2));

  const updatedWebsite = await Website.findByIdAndUpdate(
    website._id,
    {
      status: result.status,
      lastResponseTime: result.responseTime,
      lastStatusCode: result.statusCode,
      lastCheckedAt: checkedAt,
      lastError: result.errorDetails,
      totalChecks,
      successfulChecks,
      uptimePercentage,
    },
    { new: true }
  );

  return {
    website: updatedWebsite,
    check: checkRecord,
  };
};