import { sqliteTable, text, index, primaryKey } from "drizzle-orm/sqlite-core";

export const events = sqliteTable("events", {
  calendar: text("calendar").notNull(),
  id: text("id").notNull(),
  title: text("title").notNull(),
  date: text("date").notNull(),
  time: text("time").notNull().default(""),
  details: text("details").notNull().default(""),
}, (t) => [primaryKey({ columns: [t.calendar, t.id] }), index("events_calendar_idx").on(t.calendar)]);
