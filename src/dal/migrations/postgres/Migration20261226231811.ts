import { Migration } from '@mikro-orm/migrations';

export class Migration20261226231811 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table "password_reset" add column "attempts" int not null default 0, add column "created_at" timestamptz null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "password_reset" drop column "attempts", drop column "created_at";`);
  }

}
