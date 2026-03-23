class LoginPage {
  constructor(page) {
    this.page = page;
    this.usernameInput = page.locator('#username');
    this.passwordInput = page.locator('#password');
    this.loginButton = page.locator('#btn_login');
    this.playbackButton = page.locator('#btn_playback');
    this.maintenanceButton = page.locator('#btn_maintenance');
  }

  async goto() {
    await this.page.goto('http://10.100.100.1');
    await this.usernameInput.waitFor({ state: 'visible' });
  }

  async login(username, password) {
    await this.usernameInput.fill(username);
    await this.passwordInput.fill(password);
    await this.loginButton.click();
    await this.playbackButton.waitFor({ state: 'visible', timeout: 15000 });
  }

  async goToPlayback() {
    // await this.playbackButton.waitFor({ state: 'visible', timeout: 15000 });
    await this.playbackButton.click();
  }

  async goToMaintenance() {
    await this.maintenanceButton.waitFor({ state: 'visible' });
    await this.maintenanceButton.click();
  }
}

module.exports = { LoginPage };