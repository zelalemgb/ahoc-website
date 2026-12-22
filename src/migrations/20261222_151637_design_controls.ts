import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_website_settings_hero_height" AS ENUM('compact', 'standard', 'tall');
  CREATE TYPE "public"."enum_website_settings_hero_card_position" AS ENUM('left', 'right');
  CREATE TYPE "public"."enum_website_settings_hero_image_fit" AS ENUM('cover', 'contain');
  CREATE TYPE "public"."enum_website_settings_home_section_order" AS ENUM('standard', 'mission-first', 'spaces-first');
  CREATE TYPE "public"."enum__website_settings_v_version_hero_height" AS ENUM('compact', 'standard', 'tall');
  CREATE TYPE "public"."enum__website_settings_v_version_hero_card_position" AS ENUM('left', 'right');
  CREATE TYPE "public"."enum__website_settings_v_version_hero_image_fit" AS ENUM('cover', 'contain');
  CREATE TYPE "public"."enum__website_settings_v_version_home_section_order" AS ENUM('standard', 'mission-first', 'spaces-first');
  ALTER TABLE "website_settings" ADD COLUMN "hero_height" "enum_website_settings_hero_height" DEFAULT 'standard';
  ALTER TABLE "website_settings" ADD COLUMN "hero_card_position" "enum_website_settings_hero_card_position" DEFAULT 'left';
  ALTER TABLE "website_settings" ADD COLUMN "hero_image_fit" "enum_website_settings_hero_image_fit" DEFAULT 'cover';
  ALTER TABLE "website_settings" ADD COLUMN "home_section_order" "enum_website_settings_home_section_order" DEFAULT 'standard';
  ALTER TABLE "_website_settings_v" ADD COLUMN "version_hero_height" "enum__website_settings_v_version_hero_height" DEFAULT 'standard';
  ALTER TABLE "_website_settings_v" ADD COLUMN "version_hero_card_position" "enum__website_settings_v_version_hero_card_position" DEFAULT 'left';
  ALTER TABLE "_website_settings_v" ADD COLUMN "version_hero_image_fit" "enum__website_settings_v_version_hero_image_fit" DEFAULT 'cover';
  ALTER TABLE "_website_settings_v" ADD COLUMN "version_home_section_order" "enum__website_settings_v_version_home_section_order" DEFAULT 'standard';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "website_settings" DROP COLUMN "hero_height";
  ALTER TABLE "website_settings" DROP COLUMN "hero_card_position";
  ALTER TABLE "website_settings" DROP COLUMN "hero_image_fit";
  ALTER TABLE "website_settings" DROP COLUMN "home_section_order";
  ALTER TABLE "_website_settings_v" DROP COLUMN "version_hero_height";
  ALTER TABLE "_website_settings_v" DROP COLUMN "version_hero_card_position";
  ALTER TABLE "_website_settings_v" DROP COLUMN "version_hero_image_fit";
  ALTER TABLE "_website_settings_v" DROP COLUMN "version_home_section_order";
  DROP TYPE "public"."enum_website_settings_hero_height";
  DROP TYPE "public"."enum_website_settings_hero_card_position";
  DROP TYPE "public"."enum_website_settings_hero_image_fit";
  DROP TYPE "public"."enum_website_settings_home_section_order";
  DROP TYPE "public"."enum__website_settings_v_version_hero_height";
  DROP TYPE "public"."enum__website_settings_v_version_hero_card_position";
  DROP TYPE "public"."enum__website_settings_v_version_hero_image_fit";
  DROP TYPE "public"."enum__website_settings_v_version_home_section_order";`)
}
