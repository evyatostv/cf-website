import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
const demo = spawn(process.execPath, ["demo.mjs"], {
  env: { ...process.env, DEMO_PORT: "18879" },
  stdio: ["ignore", "pipe", "inherit"],
});
let browser;
try {
  const [out] = await Promise.race([
    once(demo.stdout, "data"),
    once(demo, "exit"),
  ]);
  const code = out.toString().trim().split(" ").at(-1);
  browser = await chromium.launch({
    executablePath: process.env.BROWSER_PATH,
    headless: true,
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  page.on("pageerror", (e) => console.error(e.message));
  await page.goto("http://127.0.0.1:18879/staff/");
  await page.fill("#token", code);
  await page.click("#login button");
  await page.click("summary");
  for (const [name, value] of Object.entries({
    name: "Example",
    phone: "0500000000",
    email: "test@example.org",
    when: new Date(Date.now() + 86400000).toISOString().slice(0, 10) + "T11:15",
  }))
    await page.fill("[name=" + name + "]", value);
  await page.click("#create button");
  await page.click("#refresh");
  await page.check("article input[type=checkbox]");
  await page.getByText("אישור התור", { exact: true }).click();
  await page
    .locator("article button")
    .filter({ hasText: "בחדר ההמתנה" })
    .click();
  await page.locator("article button").filter({ hasText: "בטיפול" }).click();
  await page.locator("article button").filter({ hasText: "הסתיים" }).click();
  await page.locator(".status").filter({ hasText: "הסתיים" }).waitFor();
  await page.click("#logout");
  await page.locator("#login").waitFor();
  console.log("Browser flow passed");
} finally {
  await browser?.close();
  demo.kill();
}
