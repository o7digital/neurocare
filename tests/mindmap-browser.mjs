// Isolated QA only; drafts are never sent or published.
import assert from "node:assert/strict";
const { firefox } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const browser = await firefox.launch({ headless: true });
try {
  const page = await browser.newPage({
      viewport: { width: 1500, height: 1100 },
    }),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:4328/admin/#mindmap");
  await page.locator("input[name=email]").fill("reviewer@example.test");
  await page.locator("input[name=password]").fill("Neurodiversa-QA-only-2026!");
  await page
    .getByRole("button", { name: "Entrar al workspace", exact: true })
    .click();
  await page.getByRole("button", { name: "Nuevo mapa", exact: true }).waitFor();
  await page.getByRole("button", { name: "Nuevo mapa", exact: true }).click();
  await page.getByLabel("Tema", { exact: true }).fill("Plan editorial QA");
  await page
    .getByRole("button", { name: "+ Añadir subtema", exact: true })
    .click();
  await page.getByLabel("Tema", { exact: true }).fill("Tema compartido QA");
  await page
    .getByLabel("Notas y enfoque")
    .fill("Notas para desarrollar y revisar.");
  const node = page.getByRole("button", {
    name: "Idea: Tema compartido QA",
    exact: true,
  });
  let box = await node.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    box.x + box.width / 2 + 35,
    box.y + box.height / 2 + 55,
    { steps: 6 },
  );
  await page.mouse.up();
  await page.getByRole("button", { name: "Conectar", exact: true }).click();
  await node.click();
  await page
    .getByRole("button", {
      name: "Idea: PEERS · Habilidades sociales",
      exact: true,
    })
    .click();
  await page.getByRole("button", { name: "Dibujar", exact: true }).click();
  box = await page.locator(".mindmap-viewport").boundingBox();
  await page.mouse.move(box.x + 40, box.y + 40);
  await page.mouse.down();
  await page.mouse.move(box.x + 150, box.y + 100, { steps: 10 });
  await page.mouse.up();
  await page.getByRole("button", { name: "Guardar mapa", exact: true }).click();
  await page
    .getByText("Mapa guardado para el equipo.", { exact: true })
    .waitFor();
  await page.reload();
  await page.getByLabel("Tema", { exact: true }).waitFor();
  const response = await page.request.get(
    "http://127.0.0.1:4328/api/admin/mindmaps",
  );
  const data = await response.json();
  assert.equal(data.maps[0].nodes.length, 5);
  assert.equal(data.maps[0].edges.length, 5);
  assert.equal(data.maps[0].strokes.length, 1);
  assert(
    data.maps[0].nodes
      .find((n) => n.title === "Tema compartido QA")
      .notes.includes("desarrollar"),
  );
  await page
    .getByRole("button", { name: "Idea: Tema compartido QA", exact: true })
    .click();
  await page
    .getByLabel("Autora del artículo")
    .selectOption("Dra. Ariadna Mondragón");
  await page
    .getByRole("button", { name: "Crear borrador del blog", exact: true })
    .click();
  await page
    .getByRole("heading", { name: "Artículos y lecturas", exact: true })
    .waitFor();
  assert.equal(
    await page.getByLabel("Título", { exact: true }).inputValue(),
    "Tema compartido QA",
  );
  assert.equal(
    await page.locator(".management-card select").first().inputValue(),
    "Dra. Ariadna Mondragón",
  );
  await page
    .getByRole("button", { name: "Mapa mental · Temas", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Idea: Tema compartido QA", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Crear borrador para redes", exact: true })
    .click();
  await page
    .getByRole("heading", { name: "Buffer Studio", exact: true })
    .waitFor();
  const workspace = await (
    await page.request.get("http://127.0.0.1:4328/api/admin/workspace")
  ).json();
  assert(
    workspace.posts.some(
      (p) => p.title === "Tema compartido QA" && p.status === "draft",
    ),
  );
  assert(
    workspace.campaigns.some(
      (c) =>
        c.subject === "Tema compartido QA" &&
        c.kind === "social" &&
        c.mode === "draft",
    ),
  );
  await page
    .getByRole("button", { name: "Mapa mental · Temas", exact: true })
    .click();
  await page.locator(".mindmap-node").first().waitFor();
  await page.screenshot({
    path: "/tmp/neurodiversa-mindmap-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.screenshot({
    path: "/tmp/neurodiversa-mindmap-mobile.png",
    fullPage: true,
  });
  assert.deepEqual(errors, []);
  console.log(
    "Firefox: drag, connect, drawing, shared persistence, article/social draft handoff, author, mobile and JS errors verified.",
  );
} finally {
  await browser.close();
}
