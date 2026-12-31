/**
 * What the admin shows from the gym app's records, against a real PostgreSQL: the rules
 * are SQL. Runs only when RECORDS_TEST_DB points at a throwaway database, e.g.
 *   RECORDS_TEST_DB=postgres://postgres@localhost:54329/records_test npx jest gym-app-records
 * Every table in that database is dropped and recreated.
 */
import * as path from 'path';
import { DataSource } from 'typeorm';
import { AttendanceService } from '../attendance/attendance.service';
import { Attendance } from '../entities/attendance.entity';
import { Member } from '../entities/member.entity';
import { PotentialCustomer } from '../entities/potential-customer.entity';
import { Service } from '../entities/service.entity';
import { Staff } from '../entities/staff.entity';
import { SyncRecord } from '../entities/sync-record.entity';
import { MembersService } from '../members/members.service';
import { PotentialCustomersService } from '../potential-customers/potential-customers.service';
import { RecordsService } from '../records/records.service';

const url = process.env.RECORDS_TEST_DB;
const maybe = url ? describe : describe.skip;
const DAY = 864e5;
const at = (days: number) =>
  new Date(Date.now() + days * DAY).toISOString().slice(0, 19).replace('T', ' ');

maybe('Records from the gym app (PostgreSQL)', () => {
  let ds: DataSource;
  let members: MembersService;
  let prospects: PotentialCustomersService;

  const record = (entity: string, localId: number, data: Record<string, unknown>) =>
    ds.getRepository(SyncRecord).insert({
      entity,
      localId,
      memberLocalId: typeof data.member_id === 'number' ? data.member_id : null,
      data,
    } as any);
  const member = (localId: number, status: string, over: Partial<Member> = {}) =>
    ds.getRepository(Member).insert({
      localId,
      fullName: `Member ${localId}`,
      phoneNumber: '0911',
      firstRegisteredAt: new Date(),
      subscriptionStartDate: new Date(Date.now() - 60 * DAY),
      subscriptionEndDate: new Date(Date.now() - 30 * DAY),
      subscriptionStatus: status === 'active' ? 'active' : 'expired',
      status,
      ...over,
    } as any);
  const addon = (id: number, memberId: number, over: Record<string, unknown> = {}) =>
    record('member_additional_subscription', id, {
      member_id: memberId,
      additional_service_id: 1,
      status: 'active',
      frozen: 0,
      start_date: at(-10),
      end_date: at(50),
      ...over,
    });

  beforeAll(async () => {
    ds = new DataSource({
      type: 'postgres',
      url,
      entities: [path.join(__dirname, '../entities/*.entity.{ts,js}')],
      synchronize: true,
      dropSchema: true,
    });
    await ds.initialize();
    const repo = (e: any) => ds.getRepository(e) as any;
    members = new MembersService(
      repo(Member),
      repo(Staff),
      repo(SyncRecord),
      new RecordsService(repo(SyncRecord)),
    );
    prospects = new PotentialCustomersService(repo(PotentialCustomer), repo(Service));
    await ds.getRepository(Staff).insert({ localId: 9, fullName: 'Liya' } as any);
  }, 60000);
  afterAll(() => ds?.destroy());

  it('knows who gets in on an add-on without a running membership', async () => {
    await record('additional_service', 1, { name: 'Boxing' });
    await member(1, 'inactive');
    await member(2, 'active');
    await member(3, 'inactive', { subscriptionStatus: 'cancelled' });
    await member(4, 'inactive');
    await member(5, 'inactive');
    await member(6, 'inactive');
    await addon(1, 1);
    await addon(2, 2); // has a membership anyway
    await addon(3, 3); // deactivated by hand
    await addon(4, 4, { frozen: 1 });
    await addon(5, 5, { end_date: at(-1) });
    await addon(6, 6, { start_date: at(1) });

    const page = await members.findAll({ access: 'addon' } as any);
    expect(page.data.map((m) => [m.fullName, m.doorAddons?.map((a) => a.name)])).toEqual([
      ['Member 1', ['Boxing']],
    ]);
    expect((await members.getStats()).addonOnlyMembers).toBe(1);
  });

  it('counts a member for who brought them, noted on them or on the prospect they were', async () => {
    await member(20, 'active', { broughtByStaffLocalId: 9 } as any);
    await member(21, 'active');
    await record('prospect', 1, {
      full_name: 'Member 21',
      status: 'converted',
      converted_to_member_id: 21,
      brought_by_staff_id: 9,
      registered_at: at(-3),
      prospect_group_id: 1,
    });
    expect(await members.broughtByStaff()).toEqual([{ localId: 9, fullName: 'Liya', count: 2 }]);
    expect((await members.findAll({ broughtBy: 9 } as any)).meta.total).toBe(2);
  });

  it('lists a prospect group with who is known and who joined', async () => {
    const lead = await ds
      .getRepository(PotentialCustomer)
      .save({ fullName: 'Web lead', phoneNumber: '0922', status: 'pending' } as any);
    await record('prospect_group', 1, { name: 'Family', people_count: 4, created_at: at(-3) });
    await record('prospect', 2, {
      cloud_id: lead.id,
      full_name: 'Copy',
      status: 'pending',
      registered_at: at(-3),
      prospect_group_id: 1,
    });
    const [group] = await prospects.adminGroups();
    expect(group).toMatchObject({ name: 'Family', peopleCount: 4 });
    expect(group.people.map((p) => [p.fullName, p.status, p.member?.fullName])).toEqual([
      ['Member 21', 'converted', 'Member 21'],
      ['Web lead', 'pending', undefined],
    ]);
    // The website's own lead is listed once, not again as the gym app's copy of it.
    expect((await prospects.adminList({}, 10, 0)).total).toBe(2);
  });

  it("adds a day's further check-ins to that day's visit only", async () => {
    const m = await ds.getRepository(Member).findOneByOrFail({ localId: 2 });
    await ds.getRepository(Attendance).insert([
      { localId: 1, memberId: m.id, memberLocalId: 2, date: new Date('2026-10-08T05:00:00Z') },
      { localId: 2, memberId: m.id, memberLocalId: 2, date: new Date('2026-10-09T05:00:00Z') },
    ] as any);
    // 20:30 UTC on the 8th is still the 8th in Addis Ababa; 21:30 is the 9th.
    await record('repeat_check_in', 1, { member_id: 2, date: '2026-10-08 20:30:00' });
    await record('repeat_check_in', 2, { member_id: 2, date: '2026-10-08 21:30:00' });
    const visits = await new AttendanceService(ds.getRepository(Attendance)).findAll({} as any);
    expect(visits.data.map((v) => v.again.map((d) => d.toISOString()))).toEqual([
      ['2026-10-08T21:30:00.000Z'],
      ['2026-10-08T20:30:00.000Z'],
    ]);
  });
});
