import {
  Entity,
  OneToOne,
  PrimaryKey,
  Property,
  type Ref,
} from '@mikro-orm/core';
import { User } from './user.entity';

@Entity()
export class PasswordReset {
  @PrimaryKey()
  public id!: number;

  @Property()
  public pin!: string;

  @Property({ default: 0 })
  public attempts: number = 0;

  @Property({ type: Date, nullable: true })
  public createdAt?: Date;

  @OneToOne({
    entity: () => User,
    nullable: false,
    ref: true,
    mappedBy: 'passwordReset',
  })
  public user!: Ref<User>;
}
