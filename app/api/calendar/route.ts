import { env } from "cloudflare:workers";

export const dynamic = "force-dynamic";

function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

async function authorize(request: Request) {
  const key = request.headers.get("Authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if (!key) return null;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}

const validId = (id: unknown): id is string => typeof id === "string" && /^[a-zA-Z0-9-]{8,80}$/.test(id);
function validDate(s: unknown): s is string {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + "T12:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export async function GET(request: Request) {
  const calendar = await authorize(request);
  if (!calendar) return reply({ error: "Mã lịch không hợp lệ." }, 401);
  if (!env.DB) return reply({ error: "Cơ sở dữ liệu chưa sẵn sàng." }, 503);
  const rows = await env.DB.prepare("SELECT id, title, date, time, details FROM events WHERE calendar = ? ORDER BY date, time, title").bind(calendar).all();
  return reply({ events: rows.results });
}

export async function PUT(request: Request) {
  const calendar = await authorize(request);
  if (!calendar) return reply({ error: "Mã lịch không hợp lệ." }, 401);
  if (!env.DB) return reply({ error: "Cơ sở dữ liệu chưa sẵn sàng." }, 503);
  let e;
  try { e = await request.json() as Record<string, unknown>; } catch { return reply({error: "Dữ liệu không hợp lệ."}, 400); }
  if (!e || !validId(e.id) || typeof e.title !== "string" || !e.title.trim() || e.title.length > 160 || !validDate(e.date) ||
      typeof e.time !== "string" || (e.time !== "" && !/^([01]\d|2[0-3]):[0-5]\d$/.test(e.time)) ||
      typeof e.details !== "string" || e.details.length > 5000) return reply({ error: "Thông tin sự kiện không hợp lệ." }, 400);
  // IDs are scoped to a calendar, including when importing a backup.
  await env.DB.prepare("INSERT INTO events (calendar, id, title, date, time, details) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(calendar, id) DO UPDATE SET title=excluded.title, date=excluded.date, time=excluded.time, details=excluded.details")
    .bind(calendar, e.id, e.title.trim(), e.date, e.time, e.details).run();
  return reply({ ok: true });
}

export async function DELETE(request: Request) {
  const calendar = await authorize(request);
  if (!calendar) return reply({ error: "Mã lịch không hợp lệ." }, 401);
  const id = new URL(request.url).searchParams.get("id");
  if (!validId(id)) return reply({error: "Sự kiện không hợp lệ."}, 400);
  if (!env.DB) return reply({ error: "Cơ sở dữ liệu chưa sẵn sàng." }, 503);
  await env.DB.prepare("DELETE FROM events WHERE calendar = ? AND id = ?").bind(calendar, id).run();
  return reply({ ok: true });
}
