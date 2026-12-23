export default async function run(page, ui) {
  await page.goto('http://localhost:5174/login', { waitUntil: 'networkidle' });

  const email = page.getByLabel(/Magaca isticmaalaha ama email/i);
  await email.fill('testadmin@example.com');

  const pass = page.getByRole('textbox', { name: /Ereyga Sirta/i });
  await pass.fill('password123');

  await page.getByRole('button', { name: /^Gal$/ }).click();

  await page.waitForTimeout(3000);

  const result = {
    url: page.url(),
    title: await page.title(),
  };

  const errText = await page.evaluate(() => {
    const sel = [
      '[role="alert"]',
      '.error',
      '.alert-danger',
      '.text-danger',
      '.text-red',
      '[data-testid="error"]',
      '.MuiAlert-root',
    ];
    for (const s of sel) {
      const els = document.querySelectorAll(s);
      for (const el of els) {
        const t = el.innerText.trim();
        if (t) return s + '::' + t;
      }
    }
    return null;
  });
  if (errText) result.error = errText;

  result.bodyText = await page.evaluate(() => document.body.innerText);

  await page.screenshot({ path: 'C:\\Users\\muniir\\Documents\\QURANIC-ACADEMY-TSQ\\frontend\\public\\screenshots\\auth-mobile-fixes\\admin-login-result.png', fullPage: true });

  return result;
}
