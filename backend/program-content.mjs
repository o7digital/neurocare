import { parseFragment, serialize } from "parse5";
import { richTextHtml } from "./site-rich-text.mjs";

const textOf = (node) => node.nodeName === "#text"
  ? node.value
  : (node.childNodes || []).map(textOf).join("");
const blockTags = new Set(["p", "h2", "h3", "li", "ul", "ol"]);

// Presentation only: the author's original CMS value and field ID never change.
// Split pasted line breaks while retaining the inline formatting and every word.
export function formatProgramContent(value) {
  return structureProgramContent(parseFragment(richTextHtml(value)));
}

function structureProgramContent(source) {
  const lines = [];
  let parts = [], kind = "p";
  const flush = () => {
    const fragment = { nodeName: "#document-fragment", childNodes: parts };
    const text = textOf(fragment).trim();
    if (text) lines.push({ html: serialize(fragment), text, kind });
    parts = [];
  };
  const visit = (node, parents = []) => {
    if (node.nodeName === "#text") {
      let child = { nodeName: "#text", value: node.value };
      for (const parent of [...parents].reverse())
        child = { ...parent, childNodes: [child] };
      parts.push(child);
      return;
    }
    if (node.tagName === "br") return flush();
    if (blockTags.has(node.tagName)) {
      flush();
      const previous = kind;
      kind = node.tagName;
      for (const child of node.childNodes || []) visit(child, parents);
      flush();
      kind = previous;
      return;
    }
    for (const child of node.childNodes || [])
      visit(child, node.tagName ? [...parents, node] : parents);
  };
  for (const child of source.childNodes || []) visit(child);
  flush();

  const chapters = [{ topic: "overview", title: "", body: [] }];
  let chapter = chapters[0], list = [];
  const finishList = () => {
    if (list.length) chapter.body.push(`<ul>${list.join("")}</ul>`);
    list = [];
  };
  for (const [index, line] of lines.entries()) {
    const heading = line.kind === "h2" ||
      (line.text.length < 110 && /^(?:¿.+\?|(?:Who|What|How|Why).+\?)$/i.test(line.text));
    const bullet = line.kind === "li" || /^[*•]\s/.test(line.text);
    if (heading) {
      finishList();
      const topic = /habilidades|skills/i.test(line.text) ? "skills"
        : /dirigido|who/i.test(line.text) ? "audience"
        : /funciona|how/i.test(line.text) ? "method"
        : /beneficios|benefits/i.test(line.text) ? "benefits" : "details";
      chapter = { topic, title: line.html, body: [] };
      chapters.push(chapter);
    } else if (bullet) {
      // The bullet character becomes a semantic list marker, never body copy.
      const fragment = parseFragment(line.html);
      let removed = false;
      const stripMarker = (node) => {
        if (removed) return;
        if (node.nodeName === "#text" && node.value.trim()) {
          node.value = node.value.replace(/^(\s*)[*•]\s+/, "$1");
          removed = true;
        }
        for (const child of node.childNodes || []) stripMarker(child);
      };
      stripMarker(fragment);
      list.push(`<li>${serialize(fragment)}</li>`);
    } else {
      finishList();
      const subtitle = line.kind === "h3" ||
        (line.text.length < 85 && !/[.!?:]$/.test(line.text) &&
          (lines[index + 1]?.text.length || 0) > 85);
      chapter.body.push(subtitle ? `<h3>${line.html}</h3>` : `<p>${line.html}</p>`);
    }
  }
  finishList();
  return chapters.filter((c) => c.title || c.body.length).map((c) => {
    let content = "", card = false;
    for (const part of c.body) {
      if (part.startsWith("<h3>")) {
        if (card) content += "</div>";
        content += '<div class="program-topic-card" data-program-layout>';
        card = true;
      }
      content += part;
    }
    if (card) content += "</div>";
    return `<section class="program-chapter" data-program-layout data-program-topic="${c.topic}">${c.title ? `<h2>${c.title}</h2>` : ""}<div class="program-chapter-body" data-program-layout>${content}</div></section>`;
  }).join("");
}

// Keep the exact editable root, so autosave, text anchors and revisions still
// address the original field. Short introductions retain the compact layout.
export function presentProgramContent(doc) {
  const attr = (node, name) => node.attrs?.find((a) => a.name === name)?.value;
  const hasClass = (node, name) => (attr(node, "class") || "").split(/\s+/).includes(name);
  const find = (node, predicate) => predicate(node) ? node
    : (node.childNodes || []).map((child) => find(child, predicate)).find(Boolean);
  const group = find(doc, (n) => hasClass(n, "group-expanded"));
  if (!group) return;
  const copy = find(group, (n) => hasClass(n, "group-copy"));
  const body = copy && find(copy, (n) => hasClass(n, "lead"));
  const editable = body && find(body, (n) => n.tagName === "nd-edit");
  if (!editable || textOf(editable).length < 700) return;
  editable.childNodes = parseFragment(structureProgramContent(editable)).childNodes;
  for (const child of editable.childNodes) child.parentNode = editable;
  body.tagName = body.nodeName = "div";
  body.attrs.push({ name: "data-program-body", value: "" });
  body.parentNode.childNodes = body.parentNode.childNodes.filter((n) => n !== body);
  const layout = find(group, (n) => hasClass(n, "group-layout"));
  const wrapper = parseFragment('<div class="program-editorial"></div>').childNodes[0];
  wrapper.childNodes = [body];
  body.parentNode = wrapper;
  wrapper.parentNode = layout.parentNode;
  layout.parentNode.childNodes.splice(layout.parentNode.childNodes.indexOf(layout) + 1, 0, wrapper);
}
