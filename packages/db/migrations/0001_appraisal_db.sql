CREATE TABLE `catalog_checklist` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`make` text NOT NULL,
	`section` text NOT NULL,
	`item` text NOT NULL,
	`sort_order` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `catalog_market_snapshots` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`make` text NOT NULL,
	`model` text NOT NULL,
	`year` integer NOT NULL,
	`source_key` text NOT NULL,
	`listings` integer,
	`sample` integer,
	`low_cents` integer,
	`high_cents` integer,
	`avg_cents` integer,
	`avg_miles` integer,
	`kind` text NOT NULL,
	`retrieved_at` text
);
--> statement-breakpoint
CREATE TABLE `catalog_walkaway` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`make` text NOT NULL,
	`rule` text NOT NULL,
	`sort_order` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `vin_cache` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`vin` text NOT NULL,
	`vpic_json` text NOT NULL,
	`decoded_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `vin_cache_vin_unique` ON `vin_cache` (`vin`);--> statement-breakpoint
ALTER TABLE `catalog_makes` ADD `schema_version` text;--> statement-breakpoint
ALTER TABLE `catalog_makes` ADD `notes` text;--> statement-breakpoint
ALTER TABLE `catalog_sources` ADD `key` text;--> statement-breakpoint
ALTER TABLE `cases` ADD `kbb_low_cents` integer;--> statement-breakpoint
ALTER TABLE `cases` ADD `kbb_high_cents` integer;--> statement-breakpoint
ALTER TABLE `cases` ADD `kbb_source` text;