import cron from 'node-cron';
import Website from '../models/Website.js';
import { checkSingleWebsite } from './monitorService.js';

let isJobRunning = false;

/**
 * Checks all registered websites in controlled batches of 5
 * while preventing overlapping runs.
 */
export const runMonitoringCycle = async () => {
  if (isJobRunning) {
    console.log('[Scheduler] Previous monitoring cycle still running. Skipping overlap.');
    return;
  }

  isJobRunning = true;
  const startedAt = new Date().toISOString();

  try {
    const websites = await Website.find({});
    if (websites.length === 0) {
      return;
    }

    console.log(`[Scheduler] Running monitoring cycle for ${websites.length} website(s) at ${startedAt}`);

    const batchSize = 5;
    for (let i = 0; i < websites.length; i += batchSize) {
      const batch = websites.slice(i, i + batchSize);
      await Promise.allSettled(batch.map((site) => checkSingleWebsite(site)));
    }

    console.log('[Scheduler] Monitoring cycle completed.');
  } catch (error) {
    console.error(`[Scheduler] Cycle error: ${error.message}`);
  } finally {
    isJobRunning = false;
  }
};

/**
 * Starts the automatic 5-minute monitoring schedule.
 */
export const startMonitoringScheduler = () => {
  cron.schedule('*/5 * * * *', () => {
    runMonitoringCycle();
  });

  console.log('Scheduled monitoring active: checking websites every 5 minutes.');
};