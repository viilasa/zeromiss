import { parse } from 'csv-parse/sync';
import { z } from 'zod';

/** Required columns; any extra columns go into listings.details. */
const CORE = [
  'ref',
  'title',
  'purpose',
  'area',
  'property_type',
  'beds',
  'price_aed',
  'url',
] as const;

const Row = z.object({
  ref: z.string().trim().min(1),
  title: z.string().trim().min(1),
  purpose: z.enum(['sale', 'rent']),
  area: z.string().trim().min(1),
  property_type: z.string().trim().min(1),
  beds: z.coerce.number().int().min(0).max(20),
  price_aed: z.coerce.number().int().positive(),
  url: z
    .string()
    .trim()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.string().url().nullable()),
});

export interface ListingSeed {
  ref: string;
  title: string;
  purpose: 'sale' | 'rent';
  area: string;
  propertyType: string;
  beds: number;
  priceAed: number;
  url: string | null;
  details: Record<string, string>;
}

export function parseListingsCsv(text: string): ListingSeed[] {
  const records = parse(text, { columns: true, skip_empty_lines: true, trim: true }) as Record<
    string,
    string
  >[];
  return records.map((rec, i) => {
    const parsed = Row.safeParse(rec);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((x) => `${x.path.join('.')}: ${x.message}`).join('; ');
      throw new Error(`listings.csv row ${i + 2}: ${issues}`);
    }
    const r = parsed.data;
    const details: Record<string, string> = {};
    for (const [k, v] of Object.entries(rec)) {
      if (!(CORE as readonly string[]).includes(k) && v !== '') details[k] = v;
    }
    return {
      ref: r.ref,
      title: r.title,
      purpose: r.purpose,
      area: r.area,
      propertyType: r.property_type,
      beds: r.beds,
      priceAed: r.price_aed,
      url: r.url,
      details,
    };
  });
}
