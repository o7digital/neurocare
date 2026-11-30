import test from "node:test";
import assert from "node:assert/strict";
import { parseFragment } from "parse5";
import { formatProgramContent } from "../cms/program-content.mjs";
import { makeBundle, applyValues, cleanPreview } from "../cms/site-engine.mjs";

const source = `<strong>Connections & respect.</strong><br/><br/>A long introduction with <a href="https://example.test/course?lang=es&view=full">the original link</a>.<br/><strong>¿A quién está dirigido?</strong><br/>An introduction preserved word for word.<br/>* First audience item.<br/>* Second audience item.<br/><strong>¿Qué habilidades se trabajan?</strong><br/>An introduction to practical skills, without inventing new information.<br/><br/>Conversation and communication<br/>${"An original explanation, with accents: comunicación y autonomía. ".repeat(8)}<br/><strong>¿Cómo funciona el programa?<br/>An existing description of the approach:</strong><br/>* First method.<br/>* Second method.<br/>¿Qué beneficios buscamos?<br/>* First outcome.<br/>* Last outcome. .`;
const text = (html) => {
  const visit = (node) => node.nodeName === "#text" ? node.value
    : node.tagName === "br" ? " "
    : (node.childNodes || []).map(visit).join(" ");
  return visit(parseFragment(html)).replace(/[*•]\s+/g, "").replace(/\s+/g, " ").trim();
};
const sample = '<!doctype html><html><head><title>Program</title></head><body><main><section class="group-section group-expanded" id="grupos"><div><div class="group-layout"><div class="group-copy"><h1>Program title</h1><p class="lead">Introduction</p><a href="#contact">Contact</a></div><div class="group-board">Existing facts</div></div><div class="program-details">Other original content</div></div></section><section id="contact">Original contact</section></main></body></html>';

test("program presentation preserves authored words, accents, links and inline formatting", () => {
  const formatted = formatProgramContent(source);
  assert.equal(text(formatted), text(source));
  assert.match(formatted, /<h2><strong>¿A quién está dirigido\?<\/strong><\/h2>/);
  assert.match(formatted, /data-program-topic="skills"/);
  assert.match(formatted, /<h3>Conversation and communication<\/h3>/);
  assert.equal((formatted.match(/<li>/g) || []).length, 6);
  assert.match(formatted, /href="https:\/\/example.test\/course\?lang=es&amp;view=full"/);
  assert.doesNotMatch(formatted, /&amp;amp;/);
});

test("structured edits can be formatted again without losing or repeating content", () => {
  const html = '<p>Opening & introduction.</p><h2>Who is it for?</h2><p>Audience.</p><ul><li>One item.</li><li>Another item.</li></ul><h2>How does it work?</h2><p>Original method.</p>';
  assert.equal(text(formatProgramContent(html)), text(html));
  assert.match(formatProgramContent(html), /data-program-topic="audience"/);
  assert.match(formatProgramContent(html), /data-program-topic="method"/);
});

test("public and studio views keep the original field, drafts and text block anchors", () => {
  const bundle = makeBundle(sample, "/programas/habilidades-sociales/");
  const field = bundle.fields.find((f) => f.source === "Introduction");
  const documents = { [bundle.id]: { values: { [field.id]: source }, blocks: [
    { id: "test-following-block", type: "text", html: "An existing saved block.", anchor: `text:${field.id}`, position: "after" },
  ] } };
  const before = structuredClone({ documents, bundle });
  const preview = applyValues(bundle, documents, { preview: true });
  const published = applyValues(bundle, documents);
  assert.deepEqual({ documents, bundle }, before);
  assert.match(preview, new RegExp(field.id));
  assert.match(preview, /data-program-body/);
  assert.doesNotMatch(preview, /<nd-edit[^>]*>\s*<nd-edit/);
  const findAll = (node, predicate) => [
    ...(predicate(node) ? [node] : []),
    ...(node.childNodes || []).flatMap((child) => findAll(child, predicate)),
  ];
  const body = findAll(parseFragment(preview),
    (n) => n.attrs?.some((a) => a.name === "data-program-body"))[0];
  assert.equal(findAll(body, (n) => n.tagName === "nd-edit").length, 1);
  assert.match(published, /class="program-editorial"/);
  assert.match(published, /Existing facts/);
  assert.match(published, /Other original content/);
  assert.match(published, /Original contact/);
  assert.equal((published.match(/An existing saved block\./g) || []).length, 1);
  assert.match(published, /Connections &amp; respect/);
  assert.doesNotMatch(published, /&amp;amp;/);
  assert.match(cleanPreview(preview, bundle.path), /data-program-topic="skills"/);
  assert.doesNotMatch(applyValues(bundle, {}), /class="program-editorial"/);
});
