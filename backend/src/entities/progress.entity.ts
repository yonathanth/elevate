import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/** A member's target for one measurement, in the units shown (kg for masses). */
@Entity('progress_goal')
@Index('idx_progress_goal_member_metric', ['memberLocalId', 'metric'], { unique: true })
export class ProgressGoal {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ type: 'int' })
  memberLocalId: number;

  @Column({ type: 'varchar', length: 40 })
  metric: string;

  @Column({ type: 'double precision' })
  target: number;

  @Column({ type: 'int', nullable: true })
  setById: number | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  setByName: string | null;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}

/** How often a member should come for a progress check, set by their trainer or staff. */
@Entity('progress_schedule')
export class ProgressSchedule {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ type: 'int', unique: true })
  memberLocalId: number;

  @Column({ type: 'int' })
  intervalDays: number;

  @Column({ type: 'int', nullable: true })
  setById: number | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  setByName: string | null;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
