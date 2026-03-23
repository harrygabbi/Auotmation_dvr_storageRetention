class PlaybackPage {
  constructor(page) {
    this.page = page;

    // if there is only one iframe on the playback page, this can work
    // if there are multiple iframes, replace 'iframe' with a more specific selector
    this.frame = page.frameLocator('iframe');

    this.prevMonthButton = this.frame.locator('.lava-calendar-prevmonth');
  }

  formatDate(date) {
    const y = date.getFullYear();
    const m = date.getMonth() + 1;
    const d = date.getDate();
    return `${y}/${m}/${d}`;
  }

  getDayCell(date) {
    const dateStr = this.formatDate(date);
    return this.frame.locator(`td[data-date="${dateStr}"]`);
  }

  isTransparent(bgColor) {
    return (
      !bgColor ||
      bgColor === 'transparent' ||
      bgColor === 'rgba(0, 0, 0, 0)'
    );
  }

  async waitUntilCalendarLoads() {
    await this.prevMonthButton.waitFor({ state: 'visible', timeout: 15000 });
    await this.page.waitForTimeout(1000);
  }

  async showMonthContaining(date) {
    const targetDate = this.formatDate(date);

    while (true) {
      const cell = this.getDayCell(date);

      if ((await cell.count()) > 0) {
        await cell.first().waitFor({ state: 'visible', timeout: 5000 });
        await this.page.waitForTimeout(1000); // let calendar markers finish rendering
        return;
      }

      await this.prevMonthButton.waitFor({ state: 'visible', timeout: 15000 });
      await this.prevMonthButton.click();
      await this.page.waitForTimeout(1000);
    }
  }

  async getCellBackground(date) {
    await this.waitUntilCalendarLoads();
    await this.showMonthContaining(date);

    const cell = this.getDayCell(date).first();
    await cell.waitFor({ state: 'visible', timeout: 5000 });

    let lastSeen = 'rgba(0, 0, 0, 0)';

    for (let i = 0; i < 8; i++) {
      const info = await cell.evaluate((el) => {
        const style = window.getComputedStyle(el);
        return {
          backgroundColor: style.backgroundColor,
          className: el.className,
          innerHTML: el.innerHTML,
          text: el.textContent?.trim() || ''
        };
      });

      lastSeen = info.backgroundColor;

    //   console.log(
    //     `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()} -> ` +
    //     `bg=${info.backgroundColor}, class=${info.className}`
    //   );

      if (!this.isTransparent(info.backgroundColor)) {
        return info.backgroundColor;
      }

      await this.page.waitForTimeout(500);
    }

    return lastSeen;
  }

  async findEarliestRecordingDate() {
    let current = new Date();
    let earliestColored = null;
    let foundRecordingBlock = false;

    const maxBackDays = 3650; // 10 years safety limit
    let scanned = 0;

    while (scanned < maxBackDays) {
      const bg = await this.getCellBackground(current);
    //   console.log(`${this.formatDate(current)} -> ${bg}`);

      if (!this.isTransparent(bg)) {
        earliestColored = new Date(current);
        foundRecordingBlock = true;
      } else if (foundRecordingBlock) {
        return earliestColored;
      }

      current.setDate(current.getDate() - 1);
      scanned += 1;
    }

    throw new Error(
      'Could not find earliest recording date within 10 years. ' +
      'Calendar likely rendered late or marker detection needs adjustment.'
    );
  }

  async clickDate(date) {
    await this.showMonthContaining(date);
    const cell = this.getDayCell(date).first();
    await cell.waitFor({ state: 'visible', timeout: 5000 });
    await cell.click();
  }

  async takeScreenshot(filePath) {
    await this.page.screenshot({ path: filePath, fullPage: true });
  }

  async clickSearch() {
    const searchButton = this.frame.locator('[data-lang="STR_SEARCH"]');
    await searchButton.waitFor({ state: 'visible', timeout: 15000 });
    await searchButton.click();

    await this.page.waitForTimeout(3000);
  }
}

module.exports = { PlaybackPage };