import test from "node:test";
import assert from "node:assert/strict";
import { createApplication } from "../backend/server.mjs";
import { createSeoAccess } from "../backend/site-seo.mjs";
import { makeBundle, applyValues } from "../cms/site-engine.mjs";
import { fixtureCms } from "./cms-fixture.mjs";

const sample =
  '<html><head><title>Original</title><meta name="description" content="Description"></head><body><main><h1><strong>Protected title</strong></h1><p>Editable biography</p><img src="/photo.webp" alt="Original photo"></main></body></html>';

test("site fields distinguish SEO, body text and accessible media without changing text IDs", () => {
  const bundle = makeBundle(sample, "/");
  assert.equal(
    bundle.fields.find((f) => f.source === "Protected title").zone,
    "seo",
  );
  assert.equal(
    bundle.fields.find((f) => f.source === "Editable biography").zone,
    "text",
  );
  const image = bundle.fields.find((f) => f.kind === "image");
  assert.equal(image.zone, "media");
  assert.equal(bundle.fields.find((f) => f.id === image.altId).zone, "media");
  const html = applyValues(bundle, {
    [bundle.id]: { values: { [image.altId]: "A new accessible description" } },
  });
  assert.match(html, /alt="A new accessible description"/);
  assert.doesNotMatch(html, /data-studio-alt/);
  const noPhoto = makeBundle(
    sample.replace('<img src="/photo.webp" alt="Original photo">', ""),
    "/",
  );
  assert.deepEqual(
    bundle.fields.filter((f) => f.kind === "text").map((f) => f.id),
    noPhoto.fields.filter((f) => f.kind === "text").map((f) => f.id),
  );
});

test("SEO password access is limited to its owner session, expires and can be revoked", async () => {
  let time = 1000;
  const access = createSeoAccess({
    verify: async (_, password) => password === "test-password",
    now: () => time,
    ttl: 100,
  });
  const owner = { id: "owner", role: "owner", sessionId: "one" };
  await assert.rejects(
    access.unlock({ ...owner, role: "editor" }, "test-password"),
    (e) => e.status === 403,
  );
  await assert.rejects(
    access.unlock(owner, "incorrect"),
    (e) => e.status === 403,
  );
  await access.unlock(owner, "test-password");
  assert(access.status(owner).unlocked);
  assert(!access.status({ ...owner, sessionId: "two" }).unlocked);
  time = 1101;
  assert(!access.status(owner).unlocked);
  await access.unlock(owner, "test-password");
  assert(!access.lock(owner).unlocked);
});

test("the program module cannot bypass a protected title or overwrite it while editing dates", async () => {
  const bundle = makeBundle(
    "<html><body><main><h1 data-program-title>Original program</h1></main></body></html>",
    "/programa/",
  );
  const { cms } = await fixtureCms({ catalog: [bundle] });
  await assert.rejects(
    cms.saveProgram(
      { title: "Unauthorized title", weeks: 16, minutes: 90, start: "January" },
      { seoAuthorized: false },
    ),
    (error) => error.status === 423,
  );
  assert.equal(await cms.program(), null);
  await cms.saveProgram(
    { title: "Original program", weeks: 17, minutes: 90, start: "February" },
    { seoAuthorized: false },
  );
  assert.equal((await cms.program()).weeks, 17);
});

test("real admin APIs protect red edits and publication while allowing green text and blue alt descriptions", async (t) => {
  const bundle = makeBundle(sample, "/");
  const { cms } = await fixtureCms({ catalog: [bundle] });
  const env = {
    SITE_URL: "http://localhost:4321",
    GATEWAY_KEY: "qa-gateway-".repeat(5),
    AUTH_SECRET: "qa-auth-".repeat(6),
    VAULT_KEY: "qa-vault-".repeat(6),
    DB_PATH: ":memory:",
  };
  const app = await createApplication(env, {
    cms,
    disableWorker: true,
    providers: {},
  });
  t.after(() => app.close());
  const password = "An-isolated-test-password-927!";
  async function request(path, cookie = "", body) {
    const response = await app.handle(
      new Request(env.SITE_URL + "/api/" + path, {
        method: body ? "POST" : "GET",
        headers: {
          "x-neurodiversa-key": env.GATEWAY_KEY,
          origin: env.SITE_URL,
          cookie,
          "Content-Type": "application/json",
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      }),
    );
    return {
      status: response.status,
      data: await response.json(),
      cookie: response.headers
        .getSetCookie()
        .map((c) => c.split(";")[0])
        .join("; "),
    };
  }
  async function login(email) {
    return (await request("auth/sign-in/email", "", { email, password }))
      .cookie;
  }
  async function actor(email, role) {
    const { user } = await app.auth.api.signUpEmail({
      body: { email, password, name: role },
    });
    app.store.db.prepare("INSERT INTO members VALUES (?,?)").run(user.id, role);
    return login(email);
  }
  const owner = await actor("owner@example.test", "owner"),
    editor = await actor("editor@example.test", "editor");
  const title = bundle.fields.find((f) => f.source === "Protected title"),
    body = bundle.fields.find((f) => f.source === "Editable biography"),
    alt = bundle.fields.find((f) => f.kind === "alt");
  const save = async (cookie, values, seo) =>
    request("admin/site/save", cookie, {
      documents: [
        {
          id: bundle.id,
          revision: (await cms.page(bundle.id)).revision,
          values,
          ...(seo ? { seo } : {}),
        },
      ],
    });
  const publish = async (cookie) =>
    request("admin/site/publish", cookie, {
      confirmed: true,
      documents: [
        { id: bundle.id, revision: (await cms.page(bundle.id)).revision },
      ],
    });
  assert.equal((await save(owner, { [title.id]: "Unapproved" })).status, 423);
  assert.equal(
    (await save(editor, {}, { title: "Unapproved metadata" })).status,
    423,
  );
  assert.equal(
    (
      await save(editor, {
        [body.id]: "Cindy biography",
        [alt.id]: "Photo description",
      })
    ).status,
    200,
  );
  assert.equal((await publish(editor)).status, 200);
  assert.equal(
    (
      await request("admin/site/seo-access/unlock", owner, {
        password: "incorrect",
      })
    ).status,
    403,
  );
  assert.equal(
    (await request("admin/site/seo-access/unlock", editor, { password }))
      .status,
    403,
  );
  assert.equal(
    (await request("admin/site/seo-access/unlock", owner, { password })).status,
    200,
  );
  const otherSession = await login("owner@example.test");
  assert.equal(
    (await request("admin/site/seo-access", otherSession)).data.unlocked,
    false,
  );
  assert.equal(
    (await save(otherSession, { [title.id]: "Another session" })).status,
    423,
  );
  assert.equal(
    (
      await save(
        owner,
        { [title.id]: "Approved SEO title" },
        { title: "Approved metadata" },
      )
    ).status,
    200,
  );
  await request("admin/site/seo-access/lock", owner, {});
  assert.equal((await publish(owner)).status, 423);
  await request("admin/site/seo-access/unlock", owner, { password });
  assert.equal((await publish(owner)).status, 200);
  assert.equal(
    (await cms.published()).documents[bundle.id].values[title.id],
    "Approved SEO title",
  );
});
