import { and, asc, eq, gte, listings, lte, or, sql, type Db, type Listing } from '@zeromiss/db';

export interface ListingQuery {
  purpose?: 'sale' | 'rent';
  areas?: string[];
  beds?: number;
  minPriceAed?: number;
  maxPriceAed?: number;
  limit?: number;
}

export async function searchListings(db: Db, orgId: string, q: ListingQuery): Promise<Listing[]> {
  const conds = [eq(listings.orgId, orgId), eq(listings.active, true)];
  if (q.purpose) conds.push(eq(listings.purpose, q.purpose));
  if (q.beds != null) conds.push(eq(listings.beds, q.beds));
  if (q.minPriceAed != null) conds.push(gte(listings.priceAed, q.minPriceAed));
  if (q.maxPriceAed != null) conds.push(lte(listings.priceAed, q.maxPriceAed));
  const areas = (q.areas ?? []).map((a) => a.trim()).filter(Boolean);
  if (areas.length) {
    const areaConds = areas.map(
      (a) => sql`(${listings.area} ilike ${`%${a}%`} or ${listings.title} ilike ${`%${a}%`})`,
    );
    const anyArea = or(...areaConds);
    if (anyArea) conds.push(anyArea);
  }
  return db
    .select()
    .from(listings)
    .where(and(...conds))
    .orderBy(asc(listings.priceAed))
    .limit(Math.min(q.limit ?? 5, 10));
}

/** Compact, model-friendly line per listing. Only these facts may be quoted to buyers. */
export function formatListing(l: Listing): string {
  const beds = l.beds === 0 ? 'studio' : `${l.beds}BR`;
  const price = `AED ${l.priceAed.toLocaleString('en-US')}${l.purpose === 'rent' ? '/year' : ''}`;
  const details = Object.keys(l.details).length ? ` | ${JSON.stringify(l.details)}` : '';
  return `[${l.ref}] ${l.title} | ${l.purpose} | ${l.area} | ${l.propertyType} | ${beds} | ${price}${l.url ? ` | ${l.url}` : ''}${details}`;
}
