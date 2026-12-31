/**
 * Who brought someone in, as the gym app keeps it: on the member, or else on the
 * prospect they were before joining. Prospect rows arrive as 'prospect' sync records.
 */

/** SQL: the desktop staff id that brought the member in table alias `m`, or null. */
export function memberBroughtBySql(m = 'm'): string {
  return `COALESCE(${m}."broughtByStaffLocalId", (
    SELECT (bp.data->>'brought_by_staff_id')::int FROM sync_record bp
     WHERE bp.entity = 'prospect' AND bp."deletedAt" IS NULL
       AND bp.data->>'brought_by_staff_id' IS NOT NULL
       AND (bp.data->>'converted_to_member_id')::int = ${m}."localId"
     ORDER BY bp.data->>'converted_at' DESC NULLS LAST, bp."localId" DESC LIMIT 1))`;
}

/** SQL: a desktop timestamp (UTC, with or without a zone mark) from a record's JSON. */
export function recordTimeSql(column: string): string {
  return `((${column})::timestamp AT TIME ZONE 'UTC')`;
}
