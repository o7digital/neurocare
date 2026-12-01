// Firefox: Cindy content, green/blue editing, SEO password and verified publication.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const { firefox } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const browser = await firefox.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1512, height: 1100 },
});
const page = await context.newPage();
const base = "http://127.0.0.1:4328",
  errors = [];
const frameOf = (p) =>
  p.frameLocator('iframe[title="Página de Neuro Diversa · Editor visual"]');
async function login(p, email) {
  p.on("pageerror", (error) => errors.push(error.message));
  await p.goto(base + "/admin/#site");
  await p.locator("input[name=email]").fill(email);
  await p.locator("input[name=password]").fill("Neurodiversa-QA-only-2026!");
  await p
    .getByRole("button", { name: "Entrar al workspace", exact: true })
    .click();
  await frameOf(p).locator("h1 [data-studio-editable]").first().waitFor();
  assert.equal(await p.locator(".site-pages-list button.active small").textContent(), "/");
}
async function publish(p) {
  const response = p.waitForResponse(
    (r) =>
      r.url().endsWith("/api/admin/site/publish") &&
      r.request().method() === "POST",
  );
  await p.getByRole("button", { name: "Publicar página", exact: true }).click();
  assert.equal((await response).status(), 200);
  await p
    .getByText("Página publicada · sin cambios pendientes", { exact: true })
    .waitFor();
}
try {
  await mkdir("/tmp/neurodiversa-zones-qa", { recursive: true });
  await login(page, "reviewer@example.test");
  const frame = frameOf(page),
    title = frame.locator("h1 [data-studio-editable]").first();
  assert.equal(await title.getAttribute("data-studio-kind"), "seo");
  assert.equal(await title.getAttribute("contenteditable"), "false");
  const intro = frame
    .locator("#la-psicologa .team-person-copy > p [data-studio-editable]")
    .last();
  assert((await intro.textContent()).includes("respetuosa y compasiva"));
  assert.equal(await intro.getAttribute("data-studio-kind"), "text");
  assert.equal(await intro.getAttribute("contenteditable"), "true");
  assert.equal(
    await frame.locator("#la-psicologa details").getAttribute("open"),
    "",
  );
  const saved = page.waitForResponse(
    (r) => r.url().endsWith("/api/admin/site/save") && r.status() === 200,
  );
  await intro.fill("Biografía de Cindy compartida QA");
  await saved;
  await page.reload();
  await frame
    .locator("#la-psicologa .team-person-copy > p [data-studio-editable]")
    .filter({ hasText: "Biografía de Cindy compartida QA" })
    .waitFor();
  assert(
    !(await (await context.request.get(base + "/")).text()).includes(
      "Biografía de Cindy compartida QA",
    ),
  );
  await publish(page);
  assert(
    (await (await context.request.get(base + "/")).text()).includes(
      "Biografía de Cindy compartida QA",
    ),
  );

  await page
    .getByRole("button", { name: "Desbloquear SEO", exact: true })
    .click();
  await page
    .getByLabel("Contraseña de administración", { exact: true })
    .fill("incorrect-password");
  await page
    .getByRole("button", { name: "Desbloquear campos rojos", exact: true })
    .click();
  await page
    .getByText("La contraseña de administración no es correcta.", {
      exact: true,
    })
    .waitFor();
  await page
    .getByLabel("Contraseña de administración", { exact: true })
    .fill("Neurodiversa-QA-only-2026!");
  await page
    .getByRole("button", { name: "Desbloquear campos rojos", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Volver a proteger SEO", exact: true })
    .waitFor();
  await title.fill("Título SEO autorizado QA");
  await publish(page);
  assert(
    (await (await context.request.get(base + "/")).text()).includes(
      "Título SEO autorizado QA",
    ),
  );
  await page
    .getByRole("button", { name: "Volver a proteger SEO", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Desbloquear SEO", exact: true })
    .waitFor();
  assert.equal(await title.getAttribute("contenteditable"), "false");

  const photo = frame.locator("#la-psicologa img[data-studio-photo]");
  assert.equal(await photo.getAttribute("data-studio-kind"), "media");
  await photo.click({ force: true });
  await page
    .getByLabel("Descripción de la fotografía", { exact: true })
    .fill("Retrato de Cindy QA");
  await publish(page);
  assert(
    (await (await context.request.get(base + "/")).text()).includes(
      'alt="Retrato de Cindy QA"',
    ),
  );

  await page
    .getByRole("tab", { name: "Bloques y columnas", exact: true })
    .click();
  await page.getByRole("button", { name: "+ Vídeo", exact: true }).click();
  await page
    .getByLabel("Dirección del archivo", { exact: true })
    .fill("https://youtu.be/dQw4w9WgXcQ");
  await page
    .getByRole("button", { name: "Guardar cambios", exact: true })
    .first()
    .click();
  await page
    .getByText("Cambios guardados en Directus.", { exact: true })
    .waitFor();
  await page.getByRole("tab", { name: "Editor visual", exact: true }).click();
  const video = frame.locator("[data-studio-video]");
  await video.waitFor();
  assert.equal(await video.getAttribute("data-studio-kind"), "media");
  await video.click();
  await page.getByRole("button", { name: "Editar vídeo", exact: true }).click();
  await page.getByLabel("Dirección del archivo", { exact: true }).waitFor();
  assert.equal(
    await page
      .getByLabel("Dirección del archivo", { exact: true })
      .inputValue(),
    "https://youtu.be/dQw4w9WgXcQ",
  );
  await page.getByRole("tab", { name: "Editor visual", exact: true }).click();
  await frame.locator("h1 [data-studio-editable]").first().waitFor();
  await page.screenshot({
    path: "/tmp/neurodiversa-zones-qa/desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.screenshot({
    path: "/tmp/neurodiversa-zones-qa/mobile.png",
    fullPage: true,
  });

  const staff = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const editor = await staff.newPage();
  await login(editor, "editor@example.test");
  assert(
    await editor
      .getByRole("button", { name: "Desbloquear SEO", exact: true })
      .isDisabled(),
  );
  assert.equal(
    await frameOf(editor)
      .locator("h1 [data-studio-editable]")
      .first()
      .getAttribute("contenteditable"),
    "false",
  );
  await frameOf(editor)
    .locator("#la-psicologa .team-person-copy > p [data-studio-editable]")
    .last()
    .fill("Texto de Cindy publicado por su equipo QA");
  await publish(editor);
  assert(
    (await (await staff.request.get(base + "/")).text()).includes(
      "Texto de Cindy publicado por su equipo QA",
    ),
  );
  assert.deepEqual(errors, []);
  console.log(
    "Firefox: Cindy draft/publication, owner password, red SEO protection, green staff editing, blue image alt/video editing and mobile layout pass.",
  );
} finally {
  await browser.close();
}
