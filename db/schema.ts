import { doublePrecision, index, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core'

export const planets = pgTable('planets', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  massKg: doublePrecision('mass_kg').notNull(),
  temperatureCelsius: integer('temperature_celsius').notNull(),
})

export const bookings = pgTable(
  'bookings',
  {
    id: serial('id').primaryKey(),
    ticketId: text('ticket_id').notNull().unique(),
    customerName: text('customer_name').notNull(),
    phone: text('phone').notNull(),
    area: text('area').notNull(),
    device: text('device').notNull(),
    service: text('service').notNull(),
    mode: text('mode').notNull(),
    preferredDate: text('preferred_date').notNull(),
    timeSlot: text('time_slot').notNull(),
    notes: text('notes').notNull().default(''),
    estimatedQuote: text('estimated_quote').notNull().default(''),
    status: text('status').notNull().default('pending'),
    source: text('source').notNull().default('website'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('bookings_phone_idx').on(table.phone),
    index('bookings_status_idx').on(table.status),
    index('bookings_created_at_idx').on(table.createdAt),
  ]
)

export const quoteLogs = pgTable(
  'quote_logs',
  {
    id: serial('id').primaryKey(),
    device: text('device').notNull(),
    servicesJson: text('services_json').notNull(),
    estMinInr: integer('est_min_inr').notNull(),
    estMaxInr: integer('est_max_inr').notNull(),
    estHours: integer('est_hours').notNull(),
    speedGainPct: integer('speed_gain_pct').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('quote_logs_created_at_idx').on(table.createdAt)]
)
