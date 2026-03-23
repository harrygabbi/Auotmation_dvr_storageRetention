class MaintenancePage {
  constructor(page) {
    this.page = page;
    this.storagePageUrl = '/pages/maintenance/menu/storage/default.html';
  }

  async getMaintenanceFrame(timeout = 15000) {
    const endTime = Date.now() + timeout;

    await this.page.waitForSelector('iframe', { state: 'attached', timeout });

    while (Date.now() < endTime) {
      const frames = this.page.frames();

      for (const frame of frames) {
        const url = frame.url() || '';

        if (url.includes('/pages/maintenance/')) {
          return frame;
        }

        const storageLink = frame.locator(
          `a[data-url="${this.storagePageUrl}"]`
        );

        try {
          if ((await storageLink.count()) > 0) {
            return frame;
          }
        } catch {
          // keep scanning
        }
      }

      await this.page.waitForTimeout(300);
    }

    const frameUrls = this.page.frames().map((f, i) => `[${i}] ${f.url() || 'about:blank'}`);
    throw new Error(
      `Could not find maintenance iframe.\nFrames seen:\n${frameUrls.join('\n')}`
    );
  }

  async openStoragePage() {
    const frame = await this.getMaintenanceFrame();

    const storageLink = frame.locator(
      `a[data-url="${this.storagePageUrl}"]`
    ).first();

    await storageLink.waitFor({ state: 'visible', timeout: 15000 });
    await storageLink.click();

    await frame.locator('#deviceStorageXpad').waitFor({
      state: 'attached',
      timeout: 15000
    });

    await this.page.waitForTimeout(1000);
  }

  normalizeText(value) {
    return (value || '')
      .replace(/\u00a0/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  parseNumber(value) {
    const match = String(value ?? '').match(/[\d.]+/);
    return match ? match[0] : '';
  }

  parseCapacity(capacityText) {
    const [usedRaw = '', totalRaw = ''] = String(capacityText ?? '').split('/');

    return {
      usedGb: this.parseNumber(usedRaw),
      totalGb: this.parseNumber(totalRaw)
    };
  }

  normalizeDeviceType(type) {
    const t = this.normalizeText(type).toUpperCase();

    if (t.startsWith('HDD')) return 'HDD';
    if (t.startsWith('SD')) return 'SD';

    return this.normalizeText(type);
  }

  async getStorageValues() {
    const frame = await this.getMaintenanceFrame();

    const root = frame.locator('#deviceStorageXpad');
    await root.waitFor({ state: 'attached', timeout: 15000 });

    const rows = root.locator('.basic-background.select');
    const rowCount = await rows.count();

    const results = [];

    for (let i = 0; i < rowCount; i++) {
      const row = rows.nth(i);
      const cols = row.locator('.col-sm-3');
      const colCount = await cols.count();

      if (colCount < 3) continue;

      const values = [];

      for (let j = 0; j < colCount; j++) {
        const raw = await cols.nth(j).textContent();
        values.push(this.normalizeText(raw));
      }

      const typeRaw = values[0] || '';
      const rawCapacity = values[1] || '';
      const status = values[2] || '';

      if (!typeRaw && !rawCapacity && !status) continue;

      const { usedGb, totalGb } = this.parseCapacity(rawCapacity);

      results.push({
        type: this.normalizeDeviceType(typeRaw),
        typeRaw,
        rawCapacity,
        usedGb,
        totalGb,
        status
      });
    }

    return results;
  }

  async printStorageValues() {
    const values = await this.getStorageValues();

    if (!values.length) {
      console.log('No storage values found under #deviceStorageXpad');
      return;
    }

    console.log('\n=== Storage Values ===');
    values.forEach((item, index) => {
      console.log(
        `Row ${index + 1}: ${item.typeRaw} | used=${item.usedGb} | total=${item.totalGb} | ${item.status}`
      );
    });
  }
}

module.exports = { MaintenancePage };