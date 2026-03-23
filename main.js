const path = require('path');
const { chromium } = require('playwright');
const { LoginPage } = require('./pages/LoginPage');
const { PlaybackPage } = require('./pages/PlaybackPage');
const { MaintenancePage } = require('./pages/MaintenancePage');
const { appendDeviceRow, getHourStamp } = require('./utils/csvHelper');

const INTERVAL_MS =  60*60*1000; // 1 hour

function formatCountdown(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [
    String(hours).padStart(2, '0'),
    String(minutes).padStart(2, '0'),
    String(seconds).padStart(2, '0')
  ].join(':');
}

function getRunStamp() {
  const now = new Date();

  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');

  return `${yyyy}-${mm}-${dd}_${hh}-${min}-${ss}`;
}

function getDeviceFileName(deviceType, counters) {
  if (deviceType === 'HDD') {
    counters.HDD += 1;
    return `HDD${counters.HDD}.csv`;
  }

  if (deviceType === 'SD') {
    counters.SD += 1;
    return counters.SD === 1 ? 'SD.csv' : `SD${counters.SD}.csv`;
  }

  counters.OTHER += 1;
  return `OTHER${counters.OTHER}.csv`;
}

async function waitFromScreenshotTime(screenshotTakenAt, intervalMs) {
  const targetTime = screenshotTakenAt + intervalMs;

  return new Promise((resolve) => {
    const render = () => {
      const remaining = targetTime - Date.now();

      process.stdout.write(
        `\rNext cycle in: ${formatCountdown(remaining)}`
      );

      if (remaining <= 0) {
        clearInterval(timer);
        process.stdout.write('\rNext cycle in: 00:00:00\n');
        resolve();
      }
    };

    render();
    const timer = setInterval(render, 1000);
  });
}
async function collectOneCycle(page, loginPage, playbackPage, maintenancePage) {
  await loginPage.goToPlayback();

  const earliestDate = await playbackPage.findEarliestRecordingDate();
  console.log('Earliest recording date:', playbackPage.formatDate(earliestDate));

  await playbackPage.clickDate(earliestDate);
  await playbackPage.clickSearch();

  const csvStamp = getHourStamp();
    const screenshotStamp = getRunStamp();

    const screenshotPath = path.join(
    __dirname,
    'output',
    'screenshots',
    `earliest-recording-${screenshotStamp}.png`
    );

  await playbackPage.takeScreenshot(screenshotPath);
//   console.log(`Screenshot saved -> ${screenshotPath}`);

  const screenshotTakenAt = Date.now();

  await loginPage.goToMaintenance();
  await maintenancePage.openStoragePage();

  const storageValues = await maintenancePage.getStorageValues();
  const counters = { HDD: 0, SD: 0, OTHER: 0 };

  for (const item of storageValues) {
    const fileName = getDeviceFileName(item.type, counters);
    const filePath = path.join(__dirname, 'output', 'storage', fileName);

    appendDeviceRow(filePath, {
  timestamp: csvStamp,
  usedGb: item.usedGb,
  totalGb: item.totalGb,
  status: item.status,
  rawCapacity: item.rawCapacity
});

    // console.log(`Saved -> ${filePath}`);
  }

  return screenshotTakenAt;
}

(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();

  process.on('SIGINT', async () => {
    console.log('\nStopping script...');
    await browser.close();
    process.exit(0);
  });

  const loginPage = new LoginPage(page);
  const playbackPage = new PlaybackPage(page);
  const maintenancePage = new MaintenancePage(page);

  await loginPage.goto();
  await loginPage.login('admin', '');
  await page.waitForTimeout(2000);

  while (true) {
    const screenshotTakenAt = await collectOneCycle(
      page,
      loginPage,
      playbackPage,
      maintenancePage
    );

    await waitFromScreenshotTime(screenshotTakenAt, INTERVAL_MS);
  }
})();