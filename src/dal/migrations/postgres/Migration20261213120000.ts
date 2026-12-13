import { Migration } from '@mikro-orm/migrations';

// #148: Migration20260612010041 turned garment.color into smallint, so saving
// any garment with a colour ("white") failed with 22P02 on Postgres.
export class Migration20261213120000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table "garment" alter column "color" type varchar(255) using ("color"::varchar(255));`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "garment" alter column "color" type smallint using (null);`);
  }

}
