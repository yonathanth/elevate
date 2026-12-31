import { recordTimeSql } from './brought-by';

/**
 * Add-ons that let a member in now, by the gym app's own rule: running and not frozen,
 * whatever the membership. Someone reception deactivated by hand stays out.
 */

/** SQL: conditions on the add-on subscription in sync_record alias `a` of member alias `m`. */
export function doorAddonSql(a: string, m: string): string {
  return `${a}.entity = 'member_additional_subscription' AND ${a}."deletedAt" IS NULL
    AND ${a}."memberLocalId" = ${m}."localId"
    AND ${a}.data->>'status' = 'active' AND COALESCE(${a}.data->>'frozen', '0') IN ('0', 'false')
    AND ${recordTimeSql(`${a}.data->>'start_date'`)} <= now() AND ${recordTimeSql(`${a}.data->>'end_date'`)} > now()
    AND NOT (${m}.status = 'inactive' AND ${m}."subscriptionStatus" = 'cancelled')`;
}

/** SQL: the member in alias `m` has no running membership but gets in on an add-on. */
export function onAddonOnlySql(m: string): string {
  return `(${m}.status <> 'active' AND EXISTS (SELECT 1 FROM sync_record da WHERE ${doorAddonSql('da', m)}))`;
}
