import { z } from "zod";
import { ServiceError } from "./providers.mjs";
const id = z.string().uuid();
const point = z.object({
  x: z.number().finite().min(0).max(2400),
  y: z.number().finite().min(0).max(1600),
});
export const mapSchema = z
  .object({
    id,
    revision: z.number().int().min(0),
    title: z.string().trim().min(1).max(150),
    root: id,
    nodes: z
      .array(
        point.extend({
          id,
          title: z.string().trim().min(1).max(150),
          notes: z.string().max(12000),
          color: z.enum(["blue", "coffee", "green", "rose"]),
          article: id.optional(),
          social: id.optional(),
        }),
      )
      .min(1)
      .max(150),
    edges: z
      .array(z.object({ id, from: id, to: id, label: z.string().max(100) }))
      .max(400),
    strokes: z
      .array(z.object({ id, points: z.array(point).min(2).max(3000) }))
      .max(100),
  })
  .superRefine((m, ctx) => {
    const ids = new Set(m.nodes.map((n) => n.id));
    if (
      ids.size !== m.nodes.length ||
      !ids.has(m.root) ||
      m.edges.some(
        (e) => !ids.has(e.from) || !ids.has(e.to) || e.from === e.to,
      ) ||
      new Set(m.edges.map((e) => e.id)).size !== m.edges.length
    )
      ctx.addIssue({
        code: "custom",
        message: "Revisa las ideas y sus conexiones.",
      });
  });
export async function mindmapRoute({ path, request, body, user, store, paymentReference = "" }) {
  if (!["/api/admin/mindmaps", "/api/admin/mindmaps/access"].includes(path)) return;
  const enabled = typeof paymentReference === "string" && paymentReference.trim().length >= 3;
  if (path.endsWith("/access")) {
    if (request.method !== "GET") throw new ServiceError(405, "Método no permitido.");
    return Response.json({ enabled, status: enabled ? "PAID" : "LOCKED", canManage: false, contactEmail: "osteineur@o7digital.com" }, { headers: { "Cache-Control": "no-store" } });
  }
  if (!enabled) throw new ServiceError(403, "El mapa mental es una opción de pago. Solicita su activación a O7 Digital.");
  const maps = () => store.get("editorial.mindmaps", []);
  const json = (value) =>
    Response.json(value, { headers: { "Cache-Control": "no-store" } });
  if (request.method === "GET") return json({ maps: maps() });
  if (request.method === "POST") {
    const input = mapSchema.parse(await body());
    const result = store.db.transaction(() => {
      const all = maps(),
        previous = all.find((m) => m.id === input.id);
      if ((previous?.revision || 0) !== input.revision)
        throw new ServiceError(
          409,
          "Otra persona cambió este mapa. Tus ideas siguen aquí; guarda una copia para conservarlas.",
        );
      if (!previous && all.length >= 50)
        throw new ServiceError(400, "Máximo de 50 mapas.");
      const saved = {
        ...input,
        revision: input.revision + 1,
        updated: new Date().toISOString(),
      };
      store.set("editorial.mindmaps", [
        saved,
        ...all.filter((m) => m.id !== input.id),
      ]);
      store.audit(user.id, "mindmap.save", input.id);
      return saved;
    })();
    return json(result);
  }
  if (request.method === "DELETE") {
    const input = z
      .object({ id, revision: z.number().int().positive() })
      .parse(await body());
    store.db.transaction(() => {
      const all = maps(),
        previous = all.find((m) => m.id === input.id);
      if (!previous || previous.revision !== input.revision)
        throw new ServiceError(
          409,
          "El mapa cambió. Recarga antes de eliminar.",
        );
      store.set(
        "editorial.mindmaps",
        all.filter((m) => m.id !== input.id),
      );
      store.audit(user.id, "mindmap.delete", input.id);
    })();
    return json({ ok: true });
  }
  throw new ServiceError(405, "Método no permitido.");
}
