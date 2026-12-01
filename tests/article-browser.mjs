// Isolated Firefox: blog link -> article cover -> admin upload -> publication.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";

const { firefox } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const sharp = createRequire(new URL("../backend/package.json", import.meta.url))("sharp");
const base = "http://127.0.0.1:4328";
const browser = await firefox.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
await mkdir("/tmp/neurodiversa-qa", { recursive: true });

try {
  const articles = [];
  for (const prefix of ["", "/en"]) {
    await page.goto(base + prefix + "/blog/");
    const cards = await page.locator(".blog-card").evaluateAll((nodes) =>
      nodes.map((node) => ({
        href: node.querySelector("a").getAttribute("href"),
        src: node.querySelector("img").getAttribute("src"),
        alt: node.querySelector("img").getAttribute("alt"),
      })),
    );
    assert.equal(cards.length, 8);
    await page.locator(".blog-card a").first().click();
    assert.equal(new URL(page.url()).pathname, cards[0].href);
    for (const card of cards) {
      await page.goto(base + card.href);
      const cover = page.locator("main .article-cover");
      await cover.waitFor();
      assert.equal(await cover.getAttribute("src"), card.src);
      assert.equal(await cover.getAttribute("alt"), card.alt);
      await page.waitForFunction(() => {
        const image = document.querySelector(".article-cover");
        return image.complete && image.naturalWidth > 0;
      });
      articles.push(card);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  for (const article of articles) {
    await page.goto(base + article.href);
    assert(await page.locator(".article-cover").isVisible());
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await page.screenshot({ path: "/tmp/neurodiversa-qa/article-mobile.png", fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });

  await page.goto(base + "/admin/#articles");
  await page.locator("input[name=email]").fill("reviewer@example.test");
  await page.locator("input[name=password]").fill("Neurodiversa-QA-only-2026!");
  await page.getByRole("button", { name: "Entrar al workspace", exact: true }).click();
  await page.locator(".article-page-link").first().waitFor();
  assert.equal(await page.locator(".article-page-link").count(), 16);

  const image = await sharp({
    create: { width: 960, height: 600, channels: 3, background: "#87424d" },
  }).jpeg().toBuffer();

  for (const article of [articles[0], articles[8]]) {
    await page.goto(base + "/admin/#articles");
    await page.locator(`.article-page-link[href*="${encodeURIComponent(article.href)}"]`).click();
    const frame = page.frameLocator('iframe[title="Página de Neuro Diversa · Editor visual"]');
    const cover = frame.locator(".article-cover[data-studio-photo]");
    await cover.waitFor();
    assert.equal(await page.locator(".site-pages-list button.active small").textContent(), article.href);
    assert.equal(await page.locator(".site-languages button.active").textContent(), article.href.startsWith("/en/") ? "English" : "Español");
    await cover.click({ force: true });
    await page.locator("input.visual-upload").setInputFiles({ name: "article-qa.jpg", mimeType: "image/jpeg", buffer: image });
    await page.waitForFunction(() => document.querySelector(".visual-photo")?.getAttribute("src")?.startsWith("/api/admin/site/asset/"));
    const asset = (await page.locator(".visual-photo").getAttribute("src")).split("/").at(-1);
    assert.equal((await context.request.get(base + "/api/public/site-image/" + asset)).status(), 404);
    await page.getByRole("button", { name: "Guardar cambios", exact: true }).first().click();
    await page.getByText("Cambios guardados en Directus.", { exact: true }).waitFor();
    await page.reload();
    await frame.locator(`.article-cover[src$="${asset}"]`).waitFor();
    assert(!(await (await context.request.get(base + article.href)).text()).includes(asset));
    const publication = page.waitForResponse((response) => response.url().endsWith("/api/admin/site/publish") && response.request().method() === "POST");
    await page.getByRole("button", { name: "Publicar página", exact: true }).click();
    assert.equal((await publication).status(), 200);
    await page.getByText("Página publicada. El sitio ya usa esta versión.", { exact: true }).waitFor();
    const html = await (await context.request.get(base + article.href)).text();
    assert(html.includes("/api/public/site-image/" + asset));
    assert.equal((await context.request.get(base + "/api/public/site-image/" + asset)).status(), 200);
  }
  await page.goto(base + articles[0].href);
  await page.screenshot({ path: "/tmp/neurodiversa-qa/article-desktop.png", fullPage: true });
  assert.deepEqual(errors, []);
  console.log("Firefox: all 16 article covers load, mobile layouts fit, and ES/EN admin photo upload, draft persistence and publication pass.");
} finally {
  await browser.close();
}
