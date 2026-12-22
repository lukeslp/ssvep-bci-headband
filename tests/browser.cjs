// Optional browser rehearsal. Requires Playwright and its Chromium runtime.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true });
  const origin = "https://package.test/ssvep-bci-headband/";
  const directory = path.resolve(__dirname, "../offline");
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", route => {
      const url = route.request().url().split("?")[0];
      const file = ["index.html", "presentation.html"].find(name => url === origin + name);
      if (!file) return route.abort();
      return route.fulfill({ contentType: "text/html", body: fs.readFileSync(path.join(directory, file)) });
    });
    await page.goto(origin + "presentation.html");
    await page.keyboard.press("End");
    assert.equal(await page.locator("#counter").textContent(), "7 / 7");
    await page.keyboard.press("ArrowLeft");
    await page.getByRole("link", { name: "Run guided demo" }).click();
    await page.getByText("Demo complete", { exact: true }).waitFor({ timeout: 35000 });
    assert.equal(await page.locator("#draft").inputValue(), "I need water.");
    assert.equal(await page.locator("#total").textContent(), "5");
    await page.locator("#reset").click();
    await page.locator("#composer").click();
    for (const name of ["Spell by letter", "A–I", "A–C", "A"]) {
      await page.locator("#targets").getByRole("button", { name: new RegExp("^" + name + " [1-4]") }).click();
      await page.getByText("Selected " + name, { exact: true }).waitFor({ timeout: 6500 });
    }
    assert.equal(await page.locator("#draft").inputValue(), "A");
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    assert.deepEqual(errors, []);
    console.log("Browser rehearsal passed.");
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
