import { MigrationInterface, QueryRunner } from "typeorm";

/** Additive only: one nullable member column and three new payroll tables. */
export class BroughtByAndPayroll1798700000000 implements MigrationInterface {
    name = 'BroughtByAndPayroll1798700000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "member" ADD "broughtByStaffLocalId" integer`);
        await queryRunner.query(`CREATE INDEX "idx_member_brought_by" ON "member" ("broughtByStaffLocalId") `);
        await queryRunner.query(`CREATE TABLE "staff_pay_setup" ("id" SERIAL NOT NULL, "staffLocalId" integer NOT NULL, "baseType" character varying(10) NOT NULL DEFAULT 'none', "baseAmount" double precision NOT NULL DEFAULT '0', "cycle" character varying(10) NOT NULL DEFAULT 'monthly', "cycleDays" integer NOT NULL DEFAULT '30', "cycleStart" character varying(10) NOT NULL, "deductAbsence" boolean NOT NULL DEFAULT false, "workDays" integer array NOT NULL DEFAULT '{1,2,3,4,5,6}', "active" boolean NOT NULL DEFAULT true, "updatedByName" character varying(255), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_staff_pay_setup" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "idx_staff_pay_setup_staff" ON "staff_pay_setup" ("staffLocalId") `);
        await queryRunner.query(`CREATE TABLE "staff_revenue_share" ("id" SERIAL NOT NULL, "staffLocalId" integer NOT NULL, "scope" character varying(30) NOT NULL, "targetKind" character varying(10), "targetLocalId" integer, "rateType" character varying(10) NOT NULL, "rate" double precision NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_staff_revenue_share" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_staff_revenue_share_staff" ON "staff_revenue_share" ("staffLocalId") `);
        await queryRunner.query(`CREATE TABLE "staff_payout" ("id" SERIAL NOT NULL, "staffLocalId" integer NOT NULL, "periodStart" character varying(10) NOT NULL, "periodEnd" character varying(10) NOT NULL, "status" character varying(10) NOT NULL, "calculatedAmount" double precision NOT NULL DEFAULT '0', "lines" jsonb NOT NULL DEFAULT '[]', "computedAt" TIMESTAMP WITH TIME ZONE, "paidAmount" double precision, "paidDate" character varying(10), "paymentMethod" character varying(100), "note" text, "paidById" integer, "paidByName" character varying(255), "paidAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_staff_payout" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_staff_payout_staff" ON "staff_payout" ("staffLocalId") `);
        await queryRunner.query(`CREATE INDEX "idx_staff_payout_status" ON "staff_payout" ("status") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "idx_staff_payout_period" ON "staff_payout" ("staffLocalId", "periodStart") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "staff_payout"`);
        await queryRunner.query(`DROP TABLE "staff_revenue_share"`);
        await queryRunner.query(`DROP TABLE "staff_pay_setup"`);
        await queryRunner.query(`DROP INDEX "public"."idx_member_brought_by"`);
        await queryRunner.query(`ALTER TABLE "member" DROP COLUMN "broughtByStaffLocalId"`);
    }

}
