/** The moment website finances start (Admin > Settings), or no limit when unset. */
const FINANCE_SINCE = `COALESCE((SELECT ss."value"::timestamptz FROM site_setting ss WHERE ss."key" = 'finance_start_at'), '-infinity'::timestamptz)`;

/**
 * Records counted in website finances: on or after the finance start date. For
 * TypeORM query builders (property names).
 */
export function countedFinance(alias: string): string {
  return `(${alias}.transactionDate >= ${FINANCE_SINCE})`;
}

/** The same, for raw SQL (column names). */
export function countedFinanceRaw(alias: string): string {
  return `(${alias}."transactionDate" >= ${FINANCE_SINCE})`;
}

/**
 * Income that counts as revenue, as the desktop dashboard counts it: income that was
 * not cancelled, refunded or left pending. A missing status is a paid one.
 */
export function paidIncome(alias: string): string {
  return (
    `(${alias}.transactionType = 'income' AND ` +
    `COALESCE(${alias}.paymentStatus, 'paid') NOT IN ('cancelled', 'refunded', 'pending') AND ` +
    `${countedFinance(alias)})`
  );
}

/**
 * Net revenue, one definition for every screen: paid income minus income reversals
 * (refunds and undone payments, `negative_return`). A reversal counts on the day it was
 * made, so a refund lowers the period it happened in and past periods never change.
 * Expense reversals (`positive_return`) undo an expense and are not revenue.
 *
 * Rows that count toward revenue (TypeORM property names); sum them with signedRevenue.
 */
export function revenueRow(alias: string): string {
  return revenueRowSql({
    type: `${alias}.transactionType`,
    status: `${alias}.paymentStatus`,
    date: `${alias}.transactionDate`,
    ref: `${alias}.referenceTransactionId`,
  });
}

/** A revenue row's amount: positive for income, negative for an income reversal. */
export function signedRevenue(alias: string): string {
  return `CASE WHEN ${alias}.transactionType = 'negative_return' THEN -${alias}.amount ELSE ${alias}.amount END`;
}

/** revenueRow for raw SQL (column names; the caller filters deleted rows). */
export function revenueRowRaw(alias: string): string {
  return revenueRowSql({
    type: `${alias}."transactionType"`,
    status: `${alias}."paymentStatus"`,
    date: `${alias}."transactionDate"`,
    ref: `${alias}."referenceTransactionId"`,
  });
}

/** signedRevenue for raw SQL. */
export function signedRevenueRaw(alias: string): string {
  return `CASE WHEN ${alias}."transactionType" = 'negative_return' THEN -${alias}.amount ELSE ${alias}.amount END`;
}

/**
 * Paid income, or an income reversal. A reversal whose original payment is already left
 * out (marked cancelled or refunded by hand) is not subtracted again.
 */
function revenueRowSql(c: { type: string; status: string; date: string; ref: string }): string {
  const ignoredOriginal =
    `EXISTS (SELECT 1 FROM "transaction" orig WHERE orig."localId" = ${c.ref} ` +
    `AND orig."deletedAt" IS NULL ` +
    `AND COALESCE(orig."paymentStatus", 'paid') IN ('cancelled', 'refunded'))`;
  return (
    `(${c.date} >= ${FINANCE_SINCE} AND (` +
    `(${c.type} = 'income' AND COALESCE(${c.status}, 'paid') NOT IN ('cancelled', 'refunded', 'pending')) OR ` +
    `(${c.type} = 'negative_return' AND COALESCE(${c.status}, 'paid') NOT IN ('cancelled', 'pending') ` +
    `AND NOT ${ignoredOriginal})))`
  );
}

/** Joins each income reversal to the payment it reverses (property names). */
export const REVERSED_PAYMENT_JOIN = (alias: string, originalAlias: string) =>
  `${originalAlias}.localId = ${alias}.referenceTransactionId AND ${alias}.transactionType = 'negative_return'`;

/**
 * What a payment was for, as the desktop's "revenue by source" names it: add-ons,
 * drop-ins and inventory sales by what was sold, everything else by the membership's
 * category. With originalAlias, a reversal falls back to its original payment's tags,
 * so a refunded drop-in comes out of Drop-ins.
 */
export function revenueSource(alias: string, serviceAlias: string, originalAlias?: string): string {
  const f = (field: string) =>
    originalAlias ? `COALESCE(${alias}.${field}, ${originalAlias}.${field})` : `${alias}.${field}`;
  return (
    `CASE WHEN ${f('stockCountLocalId')} IS NOT NULL THEN 'Inventory' ` +
    `WHEN ${f('additionalServiceLocalId')} IS NOT NULL THEN 'Add-ons' ` +
    `WHEN ${f('usageServiceLocalId')} IS NOT NULL THEN 'Drop-ins' ` +
    `ELSE COALESCE(${serviceAlias}.category, 'Other') END`
  );
}
