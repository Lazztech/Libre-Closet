import { Migration } from '@mikro-orm/migrations';

export class Migration20261226231806 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table \`password_reset\` add column \`attempts\` integer not null default 0;`);
    this.addSql(`alter table \`password_reset\` add column \`created_at\` datetime null;`);
  }

}
