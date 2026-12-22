import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_spaces_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__spaces_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__spaces_v_published_locale" AS ENUM('en', 'am');
  CREATE TYPE "public"."enum_pages_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__pages_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__pages_v_published_locale" AS ENUM('en', 'am');
  CREATE TYPE "public"."enum_site_copy_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__site_copy_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__site_copy_v_published_locale" AS ENUM('en', 'am');
  CREATE TABLE "spaces" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"slug" varchar,
  	"position" numeric DEFAULT 100,
  	"amharic_label" varchar,
  	"image_id" integer,
  	"show_on_home" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"deleted_at" timestamp(3) with time zone,
  	"_status" "enum_spaces_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "spaces_locales" (
  	"title" varchar,
  	"description" varchar,
  	"caption" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_spaces_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_slug" varchar,
  	"version_position" numeric DEFAULT 100,
  	"version_amharic_label" varchar,
  	"version_image_id" integer,
  	"version_show_on_home" boolean DEFAULT true,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version_deleted_at" timestamp(3) with time zone,
  	"version__status" "enum__spaces_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__spaces_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_spaces_v_locales" (
  	"version_title" varchar,
  	"version_description" varchar,
  	"version_caption" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "pages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"slug" varchar,
  	"hero_image_id" integer,
  	"show_in_navigation" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"deleted_at" timestamp(3) with time zone,
  	"_status" "enum_pages_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "pages_locales" (
  	"title" varchar,
  	"eyebrow" varchar,
  	"body" jsonb,
  	"navigation_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_slug" varchar,
  	"version_hero_image_id" integer,
  	"version_show_in_navigation" boolean DEFAULT false,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version_deleted_at" timestamp(3) with time zone,
  	"version__status" "enum__pages_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__pages_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_pages_v_locales" (
  	"version_title" varchar,
  	"version_eyebrow" varchar,
  	"version_body" jsonb,
  	"version_navigation_label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "site_copy" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"section" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_site_copy_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "site_copy_locales" (
  	"value" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_site_copy_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_key" varchar,
  	"version_section" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__site_copy_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__site_copy_v_published_locale",
  	"latest" boolean
  );
  
  CREATE TABLE "_site_copy_v_locales" (
  	"version_value" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "events" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_events_v" ADD COLUMN "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "stories" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_stories_v" ADD COLUMN "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "artists" ADD COLUMN "position" numeric DEFAULT 100;
  ALTER TABLE "artists" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_artists_v" ADD COLUMN "version_position" numeric DEFAULT 100;
  ALTER TABLE "_artists_v" ADD COLUMN "version_deleted_at" timestamp(3) with time zone;
  ALTER TABLE "media" ADD COLUMN "source_key" varchar;
  ALTER TABLE "media" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "spaces_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "pages_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "site_copy_id" integer;
  ALTER TABLE "website_settings" ADD COLUMN "content_initialized" boolean DEFAULT false;
  ALTER TABLE "website_settings" ADD COLUMN "statement_image_id" integer;
  ALTER TABLE "website_settings" ADD COLUMN "website_logo_id" integer;
  ALTER TABLE "website_settings" ADD COLUMN "show_hero" boolean DEFAULT true;
  ALTER TABLE "website_settings" ADD COLUMN "show_statement" boolean DEFAULT true;
  ALTER TABLE "website_settings" ADD COLUMN "show_visit" boolean DEFAULT true;
  ALTER TABLE "website_settings" ADD COLUMN "show_events_nav" boolean DEFAULT true;
  ALTER TABLE "website_settings" ADD COLUMN "show_spaces_nav" boolean DEFAULT true;
  ALTER TABLE "website_settings" ADD COLUMN "show_artists_nav" boolean DEFAULT true;
  ALTER TABLE "website_settings" ADD COLUMN "show_about_nav" boolean DEFAULT true;
  ALTER TABLE "website_settings" ADD COLUMN "instagram_url" varchar DEFAULT '#';
  ALTER TABLE "website_settings" ADD COLUMN "facebook_url" varchar DEFAULT '#';
  ALTER TABLE "website_settings" ADD COLUMN "youtube_url" varchar DEFAULT '#';
  ALTER TABLE "website_settings" ADD COLUMN "palace_museum_url" varchar DEFAULT '#';
  ALTER TABLE "_website_settings_v" ADD COLUMN "version_content_initialized" boolean DEFAULT false;
  ALTER TABLE "_website_settings_v" ADD COLUMN "version_statement_image_id" integer;
  ALTER TABLE "_website_settings_v" ADD COLUMN "version_website_logo_id" integer;
  ALTER TABLE "_website_settings_v" ADD COLUMN "version_show_hero" boolean DEFAULT true;
  ALTER TABLE "_website_settings_v" ADD COLUMN "version_show_statement" boolean DEFAULT true;
  ALTER TABLE "_website_settings_v" ADD COLUMN "version_show_visit" boolean DEFAULT true;
  ALTER TABLE "_website_settings_v" ADD COLUMN "version_show_events_nav" boolean DEFAULT true;
  ALTER TABLE "_website_settings_v" ADD COLUMN "version_show_spaces_nav" boolean DEFAULT true;
  ALTER TABLE "_website_settings_v" ADD COLUMN "version_show_artists_nav" boolean DEFAULT true;
  ALTER TABLE "_website_settings_v" ADD COLUMN "version_show_about_nav" boolean DEFAULT true;
  ALTER TABLE "_website_settings_v" ADD COLUMN "version_instagram_url" varchar DEFAULT '#';
  ALTER TABLE "_website_settings_v" ADD COLUMN "version_facebook_url" varchar DEFAULT '#';
  ALTER TABLE "_website_settings_v" ADD COLUMN "version_youtube_url" varchar DEFAULT '#';
  ALTER TABLE "_website_settings_v" ADD COLUMN "version_palace_museum_url" varchar DEFAULT '#';
  ALTER TABLE "spaces" ADD CONSTRAINT "spaces_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "spaces_locales" ADD CONSTRAINT "spaces_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."spaces"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_spaces_v" ADD CONSTRAINT "_spaces_v_parent_id_spaces_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."spaces"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_spaces_v" ADD CONSTRAINT "_spaces_v_version_image_id_media_id_fk" FOREIGN KEY ("version_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_spaces_v_locales" ADD CONSTRAINT "_spaces_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_spaces_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages" ADD CONSTRAINT "pages_hero_image_id_media_id_fk" FOREIGN KEY ("hero_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_locales" ADD CONSTRAINT "pages_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_parent_id_pages_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_hero_image_id_media_id_fk" FOREIGN KEY ("version_hero_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_locales" ADD CONSTRAINT "_pages_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_copy_locales" ADD CONSTRAINT "site_copy_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."site_copy"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_site_copy_v" ADD CONSTRAINT "_site_copy_v_parent_id_site_copy_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."site_copy"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_site_copy_v_locales" ADD CONSTRAINT "_site_copy_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_site_copy_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "spaces_slug_idx" ON "spaces" USING btree ("slug");
  CREATE INDEX "spaces_image_idx" ON "spaces" USING btree ("image_id");
  CREATE INDEX "spaces_updated_at_idx" ON "spaces" USING btree ("updated_at");
  CREATE INDEX "spaces_created_at_idx" ON "spaces" USING btree ("created_at");
  CREATE INDEX "spaces_deleted_at_idx" ON "spaces" USING btree ("deleted_at");
  CREATE INDEX "spaces__status_idx" ON "spaces" USING btree ("_status");
  CREATE UNIQUE INDEX "spaces_locales_locale_parent_id_unique" ON "spaces_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "spaces_locales_parent_id_idx" ON "spaces_locales" USING btree ("_parent_id");
  CREATE INDEX "_spaces_v_parent_idx" ON "_spaces_v" USING btree ("parent_id");
  CREATE INDEX "_spaces_v_version_version_slug_idx" ON "_spaces_v" USING btree ("version_slug");
  CREATE INDEX "_spaces_v_version_version_image_idx" ON "_spaces_v" USING btree ("version_image_id");
  CREATE INDEX "_spaces_v_version_version_updated_at_idx" ON "_spaces_v" USING btree ("version_updated_at");
  CREATE INDEX "_spaces_v_version_version_created_at_idx" ON "_spaces_v" USING btree ("version_created_at");
  CREATE INDEX "_spaces_v_version_version_deleted_at_idx" ON "_spaces_v" USING btree ("version_deleted_at");
  CREATE INDEX "_spaces_v_version_version__status_idx" ON "_spaces_v" USING btree ("version__status");
  CREATE INDEX "_spaces_v_created_at_idx" ON "_spaces_v" USING btree ("created_at");
  CREATE INDEX "_spaces_v_updated_at_idx" ON "_spaces_v" USING btree ("updated_at");
  CREATE INDEX "_spaces_v_snapshot_idx" ON "_spaces_v" USING btree ("snapshot");
  CREATE INDEX "_spaces_v_published_locale_idx" ON "_spaces_v" USING btree ("published_locale");
  CREATE INDEX "_spaces_v_latest_idx" ON "_spaces_v" USING btree ("latest");
  CREATE UNIQUE INDEX "_spaces_v_locales_locale_parent_id_unique" ON "_spaces_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_spaces_v_locales_parent_id_idx" ON "_spaces_v_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_slug_idx" ON "pages" USING btree ("slug");
  CREATE INDEX "pages_hero_image_idx" ON "pages" USING btree ("hero_image_id");
  CREATE INDEX "pages_updated_at_idx" ON "pages" USING btree ("updated_at");
  CREATE INDEX "pages_created_at_idx" ON "pages" USING btree ("created_at");
  CREATE INDEX "pages_deleted_at_idx" ON "pages" USING btree ("deleted_at");
  CREATE INDEX "pages__status_idx" ON "pages" USING btree ("_status");
  CREATE UNIQUE INDEX "pages_locales_locale_parent_id_unique" ON "pages_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_locales_parent_id_idx" ON "pages_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_parent_idx" ON "_pages_v" USING btree ("parent_id");
  CREATE INDEX "_pages_v_version_version_slug_idx" ON "_pages_v" USING btree ("version_slug");
  CREATE INDEX "_pages_v_version_version_hero_image_idx" ON "_pages_v" USING btree ("version_hero_image_id");
  CREATE INDEX "_pages_v_version_version_updated_at_idx" ON "_pages_v" USING btree ("version_updated_at");
  CREATE INDEX "_pages_v_version_version_created_at_idx" ON "_pages_v" USING btree ("version_created_at");
  CREATE INDEX "_pages_v_version_version_deleted_at_idx" ON "_pages_v" USING btree ("version_deleted_at");
  CREATE INDEX "_pages_v_version_version__status_idx" ON "_pages_v" USING btree ("version__status");
  CREATE INDEX "_pages_v_created_at_idx" ON "_pages_v" USING btree ("created_at");
  CREATE INDEX "_pages_v_updated_at_idx" ON "_pages_v" USING btree ("updated_at");
  CREATE INDEX "_pages_v_snapshot_idx" ON "_pages_v" USING btree ("snapshot");
  CREATE INDEX "_pages_v_published_locale_idx" ON "_pages_v" USING btree ("published_locale");
  CREATE INDEX "_pages_v_latest_idx" ON "_pages_v" USING btree ("latest");
  CREATE UNIQUE INDEX "_pages_v_locales_locale_parent_id_unique" ON "_pages_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_locales_parent_id_idx" ON "_pages_v_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "site_copy_key_idx" ON "site_copy" USING btree ("key");
  CREATE INDEX "site_copy_updated_at_idx" ON "site_copy" USING btree ("updated_at");
  CREATE INDEX "site_copy_created_at_idx" ON "site_copy" USING btree ("created_at");
  CREATE INDEX "site_copy__status_idx" ON "site_copy" USING btree ("_status");
  CREATE UNIQUE INDEX "site_copy_locales_locale_parent_id_unique" ON "site_copy_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "site_copy_locales_parent_id_idx" ON "site_copy_locales" USING btree ("_parent_id");
  CREATE INDEX "_site_copy_v_parent_idx" ON "_site_copy_v" USING btree ("parent_id");
  CREATE INDEX "_site_copy_v_version_version_key_idx" ON "_site_copy_v" USING btree ("version_key");
  CREATE INDEX "_site_copy_v_version_version_updated_at_idx" ON "_site_copy_v" USING btree ("version_updated_at");
  CREATE INDEX "_site_copy_v_version_version_created_at_idx" ON "_site_copy_v" USING btree ("version_created_at");
  CREATE INDEX "_site_copy_v_version_version__status_idx" ON "_site_copy_v" USING btree ("version__status");
  CREATE INDEX "_site_copy_v_created_at_idx" ON "_site_copy_v" USING btree ("created_at");
  CREATE INDEX "_site_copy_v_updated_at_idx" ON "_site_copy_v" USING btree ("updated_at");
  CREATE INDEX "_site_copy_v_snapshot_idx" ON "_site_copy_v" USING btree ("snapshot");
  CREATE INDEX "_site_copy_v_published_locale_idx" ON "_site_copy_v" USING btree ("published_locale");
  CREATE INDEX "_site_copy_v_latest_idx" ON "_site_copy_v" USING btree ("latest");
  CREATE UNIQUE INDEX "_site_copy_v_locales_locale_parent_id_unique" ON "_site_copy_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_site_copy_v_locales_parent_id_idx" ON "_site_copy_v_locales" USING btree ("_parent_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_spaces_fk" FOREIGN KEY ("spaces_id") REFERENCES "public"."spaces"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_site_copy_fk" FOREIGN KEY ("site_copy_id") REFERENCES "public"."site_copy"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "website_settings" ADD CONSTRAINT "website_settings_statement_image_id_media_id_fk" FOREIGN KEY ("statement_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "website_settings" ADD CONSTRAINT "website_settings_website_logo_id_media_id_fk" FOREIGN KEY ("website_logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_website_settings_v" ADD CONSTRAINT "_website_settings_v_version_statement_image_id_media_id_fk" FOREIGN KEY ("version_statement_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_website_settings_v" ADD CONSTRAINT "_website_settings_v_version_website_logo_id_media_id_fk" FOREIGN KEY ("version_website_logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "events_deleted_at_idx" ON "events" USING btree ("deleted_at");
  CREATE INDEX "_events_v_version_version_deleted_at_idx" ON "_events_v" USING btree ("version_deleted_at");
  CREATE INDEX "stories_deleted_at_idx" ON "stories" USING btree ("deleted_at");
  CREATE INDEX "_stories_v_version_version_deleted_at_idx" ON "_stories_v" USING btree ("version_deleted_at");
  CREATE INDEX "artists_deleted_at_idx" ON "artists" USING btree ("deleted_at");
  CREATE INDEX "_artists_v_version_version_deleted_at_idx" ON "_artists_v" USING btree ("version_deleted_at");
  CREATE UNIQUE INDEX "media_source_key_idx" ON "media" USING btree ("source_key");
  CREATE INDEX "media_deleted_at_idx" ON "media" USING btree ("deleted_at");
  CREATE INDEX "payload_locked_documents_rels_spaces_id_idx" ON "payload_locked_documents_rels" USING btree ("spaces_id");
  CREATE INDEX "payload_locked_documents_rels_pages_id_idx" ON "payload_locked_documents_rels" USING btree ("pages_id");
  CREATE INDEX "payload_locked_documents_rels_site_copy_id_idx" ON "payload_locked_documents_rels" USING btree ("site_copy_id");
  CREATE INDEX "website_settings_statement_image_idx" ON "website_settings" USING btree ("statement_image_id");
  CREATE INDEX "website_settings_website_logo_idx" ON "website_settings" USING btree ("website_logo_id");
  CREATE INDEX "_website_settings_v_version_version_statement_image_idx" ON "_website_settings_v" USING btree ("version_statement_image_id");
  CREATE INDEX "_website_settings_v_version_version_website_logo_idx" ON "_website_settings_v" USING btree ("version_website_logo_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "spaces" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "spaces_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_spaces_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_spaces_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "site_copy" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "site_copy_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_site_copy_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_site_copy_v_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "spaces" CASCADE;
  DROP TABLE "spaces_locales" CASCADE;
  DROP TABLE "_spaces_v" CASCADE;
  DROP TABLE "_spaces_v_locales" CASCADE;
  DROP TABLE "pages" CASCADE;
  DROP TABLE "pages_locales" CASCADE;
  DROP TABLE "_pages_v" CASCADE;
  DROP TABLE "_pages_v_locales" CASCADE;
  DROP TABLE "site_copy" CASCADE;
  DROP TABLE "site_copy_locales" CASCADE;
  DROP TABLE "_site_copy_v" CASCADE;
  DROP TABLE "_site_copy_v_locales" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_spaces_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_pages_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_site_copy_fk";
  
  ALTER TABLE "website_settings" DROP CONSTRAINT "website_settings_statement_image_id_media_id_fk";
  
  ALTER TABLE "website_settings" DROP CONSTRAINT "website_settings_website_logo_id_media_id_fk";
  
  ALTER TABLE "_website_settings_v" DROP CONSTRAINT "_website_settings_v_version_statement_image_id_media_id_fk";
  
  ALTER TABLE "_website_settings_v" DROP CONSTRAINT "_website_settings_v_version_website_logo_id_media_id_fk";
  
  DROP INDEX "events_deleted_at_idx";
  DROP INDEX "_events_v_version_version_deleted_at_idx";
  DROP INDEX "stories_deleted_at_idx";
  DROP INDEX "_stories_v_version_version_deleted_at_idx";
  DROP INDEX "artists_deleted_at_idx";
  DROP INDEX "_artists_v_version_version_deleted_at_idx";
  DROP INDEX "media_source_key_idx";
  DROP INDEX "media_deleted_at_idx";
  DROP INDEX "payload_locked_documents_rels_spaces_id_idx";
  DROP INDEX "payload_locked_documents_rels_pages_id_idx";
  DROP INDEX "payload_locked_documents_rels_site_copy_id_idx";
  DROP INDEX "website_settings_statement_image_idx";
  DROP INDEX "website_settings_website_logo_idx";
  DROP INDEX "_website_settings_v_version_version_statement_image_idx";
  DROP INDEX "_website_settings_v_version_version_website_logo_idx";
  ALTER TABLE "events" DROP COLUMN "deleted_at";
  ALTER TABLE "_events_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "stories" DROP COLUMN "deleted_at";
  ALTER TABLE "_stories_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "artists" DROP COLUMN "position";
  ALTER TABLE "artists" DROP COLUMN "deleted_at";
  ALTER TABLE "_artists_v" DROP COLUMN "version_position";
  ALTER TABLE "_artists_v" DROP COLUMN "version_deleted_at";
  ALTER TABLE "media" DROP COLUMN "source_key";
  ALTER TABLE "media" DROP COLUMN "deleted_at";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "spaces_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "pages_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "site_copy_id";
  ALTER TABLE "website_settings" DROP COLUMN "content_initialized";
  ALTER TABLE "website_settings" DROP COLUMN "statement_image_id";
  ALTER TABLE "website_settings" DROP COLUMN "website_logo_id";
  ALTER TABLE "website_settings" DROP COLUMN "show_hero";
  ALTER TABLE "website_settings" DROP COLUMN "show_statement";
  ALTER TABLE "website_settings" DROP COLUMN "show_visit";
  ALTER TABLE "website_settings" DROP COLUMN "show_events_nav";
  ALTER TABLE "website_settings" DROP COLUMN "show_spaces_nav";
  ALTER TABLE "website_settings" DROP COLUMN "show_artists_nav";
  ALTER TABLE "website_settings" DROP COLUMN "show_about_nav";
  ALTER TABLE "website_settings" DROP COLUMN "instagram_url";
  ALTER TABLE "website_settings" DROP COLUMN "facebook_url";
  ALTER TABLE "website_settings" DROP COLUMN "youtube_url";
  ALTER TABLE "website_settings" DROP COLUMN "palace_museum_url";
  ALTER TABLE "_website_settings_v" DROP COLUMN "version_content_initialized";
  ALTER TABLE "_website_settings_v" DROP COLUMN "version_statement_image_id";
  ALTER TABLE "_website_settings_v" DROP COLUMN "version_website_logo_id";
  ALTER TABLE "_website_settings_v" DROP COLUMN "version_show_hero";
  ALTER TABLE "_website_settings_v" DROP COLUMN "version_show_statement";
  ALTER TABLE "_website_settings_v" DROP COLUMN "version_show_visit";
  ALTER TABLE "_website_settings_v" DROP COLUMN "version_show_events_nav";
  ALTER TABLE "_website_settings_v" DROP COLUMN "version_show_spaces_nav";
  ALTER TABLE "_website_settings_v" DROP COLUMN "version_show_artists_nav";
  ALTER TABLE "_website_settings_v" DROP COLUMN "version_show_about_nav";
  ALTER TABLE "_website_settings_v" DROP COLUMN "version_instagram_url";
  ALTER TABLE "_website_settings_v" DROP COLUMN "version_facebook_url";
  ALTER TABLE "_website_settings_v" DROP COLUMN "version_youtube_url";
  ALTER TABLE "_website_settings_v" DROP COLUMN "version_palace_museum_url";
  DROP TYPE "public"."enum_spaces_status";
  DROP TYPE "public"."enum__spaces_v_version_status";
  DROP TYPE "public"."enum__spaces_v_published_locale";
  DROP TYPE "public"."enum_pages_status";
  DROP TYPE "public"."enum__pages_v_version_status";
  DROP TYPE "public"."enum__pages_v_published_locale";
  DROP TYPE "public"."enum_site_copy_status";
  DROP TYPE "public"."enum__site_copy_v_version_status";
  DROP TYPE "public"."enum__site_copy_v_published_locale";`)
}
