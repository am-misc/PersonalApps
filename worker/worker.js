import { neon } from "@neondatabase/serverless";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-API-Key"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...CORS }
  });
}

export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });

    // Protect endpoint with a personal API key
    const auth = req.headers.get("X-API-Key") || "";
    if (!env.API_KEY || auth !== env.API_KEY) {
      return json({ error: "Unauthorized" }, 401);
    }

    const sql = neon(env.DATABASE_URL);
    const url = new URL(req.url);
    const path = url.pathname;

    try {
      // Health check
      if (path === "/api/health") {
        const [{ now }] = await sql`SELECT now()`;
        return json({ ok: true, now });
      }

      // Full bootstrap sync (pull everything in one request)
      if (path === "/api/sync" && req.method === "GET") {
        const [pages, relations, categories, entries] = await Promise.all([
          // Dates are cast to text: the driver would otherwise turn them into JS Date objects
          sql`SELECT id, parent_id, page_type, title, icon, content, properties,
                     due_date::text AS due_date, is_done, created_at, updated_at
              FROM pages ORDER BY created_at DESC`,
          sql`SELECT * FROM page_relations`,
          sql`SELECT name FROM spend_categories ORDER BY id ASC`,
          sql`SELECT id, amount, category, spent_date::text AS spent_date, note, page_id
              FROM spend_entries ORDER BY spend_entries.spent_date DESC, created_at DESC`
        ]);
        return json({
          pages,
          relations,
          categories: categories.map(c => c.name),
          entries: entries.map(e => ({
            id: e.id,
            amount: Number(e.amount),
            category: e.category,
            date: e.spent_date,
            note: e.note || "",
            page_id: e.page_id || null
          }))
        });
      }

      // Upsert a page (goal / page / task / table)
      if (path === "/api/pages" && req.method === "POST") {
        const b = await req.json();
        const rows = await sql`
          INSERT INTO pages (id, parent_id, page_type, title, icon, content, properties, due_date, is_done, updated_at)
          VALUES (
            ${b.id},
            -- a parent deleted on another device becomes "no parent" instead of an error
            (SELECT id FROM pages WHERE id = ${b.parent_id || null}::uuid),
            ${b.page_type || "page"},
            ${b.title || "Untitled"}, ${b.icon || "📄"}, ${b.content || ""},
            ${JSON.stringify(b.properties || {})}::jsonb,
            ${b.due_date || null}, ${Boolean(b.is_done)}, now()
          )
          ON CONFLICT (id) DO UPDATE SET
            parent_id = EXCLUDED.parent_id,
            page_type = EXCLUDED.page_type,
            title = EXCLUDED.title,
            icon = EXCLUDED.icon,
            content = EXCLUDED.content,
            properties = EXCLUDED.properties,
            due_date = EXCLUDED.due_date,
            is_done = EXCLUDED.is_done,
            updated_at = now()
          RETURNING id, parent_id, page_type, title, icon, content, properties,
                     due_date::text AS due_date, is_done, created_at, updated_at`;
        return json(rows[0]);
      }

      // Delete a page
      if (path.startsWith("/api/pages/") && req.method === "DELETE") {
        const id = path.split("/").pop();
        await sql`DELETE FROM pages WHERE id = ${id}`;
        return json({ deleted: id });
      }

      // Add a relation between two pages
      if (path === "/api/relations" && req.method === "POST") {
        const b = await req.json();
        await sql`
          INSERT INTO page_relations (source_id, target_id, label)
          SELECT s.id, t.id, ${b.label || "related_to"}::text
          FROM pages s, pages t
          WHERE s.id = ${b.source_id}::uuid AND t.id = ${b.target_id}::uuid
          ON CONFLICT DO NOTHING`;
        return json({ ok: true });
      }

      // Delete a relation
      if (path === "/api/relations" && req.method === "DELETE") {
        const b = await req.json();
        await sql`
          DELETE FROM page_relations
          WHERE source_id = ${b.source_id} AND target_id = ${b.target_id} AND label = ${b.label || "related_to"}`;
        return json({ ok: true });
      }

      // Spending categories
      if (path === "/api/categories" && req.method === "POST") {
        const { name } = await req.json();
        await sql`INSERT INTO spend_categories (name) VALUES (${name}) ON CONFLICT DO NOTHING`;
        return json({ ok: true });
      }
      if (path === "/api/categories" && req.method === "DELETE") {
        const { name } = await req.json();
        await sql`DELETE FROM spend_categories WHERE name = ${name}`;
        return json({ ok: true });
      }

      // Spending entries
      if (path === "/api/spend" && req.method === "POST") {
        const b = await req.json();
        await sql`
          INSERT INTO spend_entries (id, amount, category, spent_date, note, page_id)
          VALUES (${b.id}, ${b.amount}, ${b.category}, ${b.date}, ${b.note || ""},
            (SELECT id FROM pages WHERE id = ${b.page_id || null}::uuid))
          ON CONFLICT (id) DO UPDATE SET
            amount = EXCLUDED.amount,
            category = EXCLUDED.category,
            spent_date = EXCLUDED.spent_date,
            note = EXCLUDED.note,
            page_id = EXCLUDED.page_id`;
        return json({ ok: true });
      }
      if (path.startsWith("/api/spend/") && req.method === "DELETE") {
        const id = path.split("/").pop();
        await sql`DELETE FROM spend_entries WHERE id = ${id}`;
        return json({ deleted: id });
      }

      return json({ error: "Not found" }, 404);
    } catch (err) {
      // Postgres classes 22/23 = the data itself is invalid, so retrying won't help
      const badData = /^2[23]/.test(err.code || "") || err instanceof SyntaxError;
      return json({ error: String(err.message || err) }, badData ? 422 : 500);
    }
  }
};
