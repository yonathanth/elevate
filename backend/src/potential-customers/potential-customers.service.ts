import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PotentialCustomer } from '../entities/potential-customer.entity';
import { Service } from '../entities/service.entity';
import { CreatePotentialCustomerDto } from './dto/create-potential-customer.dto';
import { PotentialCustomerResponseDto } from './dto/potential-customer-response.dto';
import { recordTimeSql } from '../common/brought-by';

export type ProspectStatus = 'pending' | 'converted' | 'ignored';

export interface AdminProspect {
  /** 'web-12' or 'gym-7': the two sources number their people separately */
  key: string;
  source: 'website' | 'gym';
  fullName: string;
  phoneNumber: string;
  email: string | null;
  serviceName: string | null;
  registeredAt: Date;
  status: ProspectStatus;
  member: { id: number; fullName: string } | null;
  broughtBy: { localId: number; fullName: string } | null;
  /** People asking to join together, noted at the gym */
  group: { localId: number; name: string } | null;
  notes: string | null;
}

export interface AdminProspectGroup {
  localId: number;
  name: string;
  serviceName: string | null;
  /** How many they said they are; null when it was not noted */
  peopleCount: number | null;
  notes: string | null;
  createdAt: Date;
  people: Pick<AdminProspect, 'key' | 'fullName' | 'phoneNumber' | 'status' | 'member' | 'broughtBy'>[];
}

export interface ProspectFilter {
  status?: ProspectStatus;
  source?: 'website' | 'gym';
  /** Desktop staff id */
  broughtBy?: number;
  search?: string;
}

/**
 * Website sign-ups and the prospects reception added in the gym app, as one list. The
 * gym app's copy of a website sign-up (it has a cloud_id) only adds who brought them,
 * their group and reception's notes.
 */
const PROSPECTS = `
  WITH gym AS (
    SELECT p."localId", p.data, (p.data->>'cloud_id')::int AS cloud_id,
           (p.data->>'brought_by_staff_id')::int AS brought_by,
           (p.data->>'prospect_group_id')::int AS group_id
      FROM sync_record p WHERE p.entity = 'prospect' AND p."deletedAt" IS NULL),
  people AS (
    SELECT 'web-' || pc.id AS key, 'website' AS source, pc."fullName", pc."phoneNumber", pc.email,
           s.name AS "serviceName", pc."registeredAt" AS web_at, NULL::timestamptz AS gym_at,
           pc.status, pc."convertedToMemberId" AS member_id, g.brought_by, g.group_id,
           COALESCE(g.data->>'notes', pc.notes) AS notes
      FROM potential_customer pc
      LEFT JOIN service s ON s.id = pc."serviceId"
      LEFT JOIN gym g ON g.cloud_id = pc.id
    UNION ALL
    SELECT 'gym-' || g."localId", 'gym', g.data->>'full_name', COALESCE(g.data->>'phone_number', ''), g.data->>'email',
           s.name, NULL, ${recordTimeSql("g.data->>'registered_at'")},
           g.data->>'status', m.id, g.brought_by, g.group_id, g.data->>'notes'
      FROM gym g
      LEFT JOIN service s ON s."localId" = (g.data->>'service_id')::int
      LEFT JOIN member m ON m."localId" = (g.data->>'converted_to_member_id')::int AND m."deletedAt" IS NULL
     WHERE g.cloud_id IS NULL OR NOT EXISTS (SELECT 1 FROM potential_customer pc WHERE pc.id = g.cloud_id)),
  list AS (
    SELECT p.*, m."fullName" AS member_name, st."localId" AS staff_id, st."fullName" AS staff_name,
           pg.data->>'name' AS group_name
      FROM people p
      LEFT JOIN member m ON m.id = p.member_id
      LEFT JOIN staff st ON st."localId" = COALESCE(p.brought_by, m."broughtByStaffLocalId")
      LEFT JOIN sync_record pg ON pg.entity = 'prospect_group' AND pg."localId" = p.group_id AND pg."deletedAt" IS NULL)`;

@Injectable()
export class PotentialCustomersService {
  constructor(
    @InjectRepository(PotentialCustomer)
    private readonly potentialCustomerRepository: Repository<PotentialCustomer>,
    @InjectRepository(Service)
    private readonly serviceRepository: Repository<Service>,
  ) {}

  /**
   * The website sends the gym app's plan id (what the public catalog lists); the
   * column refers to this database's service row. Unknown ids are left empty.
   */
  private async serviceRowId(localId: number | undefined): Promise<number | null> {
    if (!localId) return null;
    const service = await this.serviceRepository.findOne({ where: { localId } });
    return service?.id ?? null;
  }

  async create(
    createDto: CreatePotentialCustomerDto,
  ): Promise<PotentialCustomerResponseDto> {
    const potentialCustomer = this.potentialCustomerRepository.create({
      fullName: createDto.fullName,
      phoneNumber: createDto.phoneNumber,
      email: createDto.email || null,
      serviceId: await this.serviceRowId(createDto.serviceId),
      notes: createDto.notes || null,
      age: createDto.age ?? null,
      height: createDto.height || null,
      telegramUsername: createDto.telegramUsername || null,
      remark: createDto.remark || null,
      objective: createDto.objective || null,
      status: 'pending',
    });

    const saved = await this.potentialCustomerRepository.save(potentialCustomer);
    const withPlan = await this.potentialCustomerRepository.findOne({
      where: { id: saved.id },
      relations: ['service'],
    });
    return this.toResponseDto(withPlan ?? saved);
  }

  async findAll(
    status?: 'pending' | 'converted' | 'ignored',
    limit?: number,
    offset?: number,
    /** Name, phone or email contains this (management app only). */
    search?: string,
  ): Promise<{ data: PotentialCustomerResponseDto[]; total: number }> {
    const queryBuilder = this.potentialCustomerRepository
      .createQueryBuilder('pc')
      .leftJoinAndSelect('pc.service', 'service');

    if (status) {
      queryBuilder.andWhere('pc.status = :status', { status });
    }
    const term = search?.trim();
    if (term) {
      queryBuilder.andWhere('(pc.fullName ILIKE :term OR pc.phoneNumber ILIKE :term OR pc.email ILIKE :term)', {
        term: `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`,
      });
    }

    const total = await queryBuilder.getCount();

    if (limit !== undefined) {
      queryBuilder.limit(limit);
    }
    if (offset !== undefined) {
      queryBuilder.offset(offset);
    }

    queryBuilder.orderBy('pc.registeredAt', 'DESC');

    const potentialCustomers = await queryBuilder.getMany();
    return {
      data: potentialCustomers.map((pc) => this.toResponseDto(pc)),
      total,
    };
  }

  /**
   * The management app's list. `counts` are per status for everything else chosen, so
   * the cards stay right while one of them is the filter; `staff` is everyone who has
   * brought somebody, for the filter's choices.
   */
  async adminList(filter: ProspectFilter, limit: number, offset: number) {
    const term = filter.search?.trim();
    const args = [
      term ? `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null,
      filter.source ?? null,
      filter.broughtBy ?? null,
    ];
    const where = `($1::text IS NULL OR "fullName" ILIKE $1 OR "phoneNumber" ILIKE $1 OR email ILIKE $1)
      AND ($2::text IS NULL OR source = $2) AND ($3::int IS NULL OR staff_id = $3)`;
    const [rows, counted, staff] = await Promise.all([
      this.potentialCustomerRepository.query(
        `${PROSPECTS} SELECT * FROM list WHERE ${where} AND ($4::text IS NULL OR status = $4)
          ORDER BY COALESCE(gym_at, web_at::timestamptz) DESC, key LIMIT $5 OFFSET $6`,
        [...args, filter.status ?? null, limit, offset],
      ) as Promise<Record<string, any>[]>,
      this.potentialCustomerRepository.query(
        `${PROSPECTS} SELECT status, COUNT(*)::int AS n FROM list WHERE ${where} GROUP BY 1`,
        args,
      ) as Promise<{ status: ProspectStatus; n: number }[]>,
      this.potentialCustomerRepository.query(
        `${PROSPECTS} SELECT staff_id AS "localId", staff_name AS "fullName", COUNT(*)::int AS count
          FROM list WHERE staff_id IS NOT NULL GROUP BY 1, 2 ORDER BY 3 DESC, 2`,
      ) as Promise<{ localId: number; fullName: string; count: number }[]>,
    ]);
    const counts = { pending: 0, converted: 0, ignored: 0 };
    for (const c of counted) if (c.status in counts) counts[c.status] = c.n;
    const data = rows.map(
      (r): AdminProspect => ({
        key: r.key,
        source: r.source,
        fullName: r.fullName,
        phoneNumber: r.phoneNumber,
        email: r.email,
        serviceName: r.serviceName,
        registeredAt: r.gym_at ?? r.web_at,
        status: r.status,
        member: r.member_id ? { id: r.member_id, fullName: r.member_name } : null,
        broughtBy: r.staff_id != null ? { localId: r.staff_id, fullName: r.staff_name } : null,
        group: r.group_name != null ? { localId: r.group_id, name: r.group_name } : null,
        notes: r.notes || null,
      }),
    );
    const all = counts.pending + counts.converted + counts.ignored;
    return { data, total: filter.status ? counts[filter.status] : all, counts: { all, ...counts }, staff };
  }

  /** Groups asking to join together, newest first, each with who is known so far. */
  async adminGroups(): Promise<AdminProspectGroup[]> {
    const [groups, people] = await Promise.all([
      this.potentialCustomerRepository.query(
        `SELECT g."localId", g.data->>'name' AS name, s.name AS "serviceName", (g.data->>'people_count')::int AS "peopleCount",
                g.data->>'notes' AS notes, ${recordTimeSql("g.data->>'created_at'")} AS "createdAt"
           FROM sync_record g LEFT JOIN service s ON s."localId" = (g.data->>'service_id')::int
          WHERE g.entity = 'prospect_group' AND g."deletedAt" IS NULL ORDER BY g."localId" DESC`,
      ) as Promise<Omit<AdminProspectGroup, 'people'>[]>,
      this.potentialCustomerRepository.query(
        `${PROSPECTS} SELECT * FROM list WHERE group_name IS NOT NULL ORDER BY "fullName"`,
      ) as Promise<Record<string, any>[]>,
    ]);
    return groups.map((g) => ({
      ...g,
      people: people
        .filter((p) => p.group_id === g.localId)
        .map((p) => ({
          key: p.key,
          fullName: p.fullName,
          phoneNumber: p.phoneNumber,
          status: p.status,
          member: p.member_id ? { id: p.member_id, fullName: p.member_name } : null,
          broughtBy: p.staff_id != null ? { localId: p.staff_id, fullName: p.staff_name } : null,
        })),
    }));
  }

  async findUnconverted(
    limit?: number,
    offset?: number,
  ): Promise<{ data: PotentialCustomerResponseDto[]; total: number }> {
    return this.findAll('pending', limit, offset);
  }

  async markAsConverted(
    id: number,
    memberId: number,
  ): Promise<PotentialCustomerResponseDto> {
    const potentialCustomer = await this.potentialCustomerRepository.findOne({
      where: { id },
      relations: ['service'],
    });

    if (!potentialCustomer) {
      throw new NotFoundException(`Potential customer with ID ${id} not found`);
    }

    potentialCustomer.status = 'converted';
    potentialCustomer.convertedAt = new Date();
    potentialCustomer.convertedToMemberId = memberId;

    const saved = await this.potentialCustomerRepository.save(potentialCustomer);
    return this.toResponseDto(saved);
  }

  private toResponseDto(
    potentialCustomer: PotentialCustomer,
  ): PotentialCustomerResponseDto {
    return {
      id: potentialCustomer.id,
      fullName: potentialCustomer.fullName,
      phoneNumber: potentialCustomer.phoneNumber,
      email: potentialCustomer.email,
      registeredAt: potentialCustomer.registeredAt,
      status: potentialCustomer.status,
      convertedAt: potentialCustomer.convertedAt,
      convertedToMemberId: potentialCustomer.convertedToMemberId,
      // The gym app's plan id, which is what it and the website's catalog use.
      serviceId: potentialCustomer.service?.localId ?? null,
      serviceName: potentialCustomer.service?.name ?? null,
      notes: potentialCustomer.notes,
      age: potentialCustomer.age,
      height: potentialCustomer.height,
      telegramUsername: potentialCustomer.telegramUsername,
      remark: potentialCustomer.remark,
      objective: potentialCustomer.objective,
      createdAt: potentialCustomer.createdAt,
      updatedAt: potentialCustomer.updatedAt,
    };
  }
}

