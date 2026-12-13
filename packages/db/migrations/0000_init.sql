CREATE TABLE `backups` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`taken_at` text NOT NULL,
	`path` text NOT NULL,
	`bytes` integer,
	`reason` text
);
--> statement-breakpoint
CREATE TABLE `connections` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`key` text NOT NULL,
	`name` text NOT NULL,
	`category` text NOT NULL,
	`status` text NOT NULL,
	`planned_phase` text,
	`description` text NOT NULL,
	`docs_url` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `connections_key_unique` ON `connections` (`key`);--> statement-breakpoint
CREATE TABLE `feed_status` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`feed_id` text NOT NULL,
	`last_success_at` text,
	`last_attempt_at` text,
	`item_count` integer DEFAULT 0 NOT NULL,
	`consecutive_failures` integer DEFAULT 0 NOT NULL,
	`last_error` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `feed_status_feed_id_unique` ON `feed_status` (`feed_id`);--> statement-breakpoint
CREATE TABLE `job_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`job` text NOT NULL,
	`started_at` text NOT NULL,
	`finished_at` text,
	`duration_ms` integer,
	`status` text NOT NULL,
	`error` text
);
--> statement-breakpoint
CREATE TABLE `probe_results` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`probe` text NOT NULL,
	`ran_at` text NOT NULL,
	`ok` integer NOT NULL,
	`raw_path` text,
	`summary` text
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`settings_version` integer NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `settings_audit` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`changed_by` text DEFAULT 'brian' NOT NULL,
	`path` text NOT NULL,
	`old_value` text,
	`new_value` text
);
--> statement-breakpoint
CREATE TABLE `catalog_makes` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`make` text NOT NULL,
	`code` text NOT NULL,
	`catalog_version` text NOT NULL,
	`built_on` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `catalog_makes_make_unique` ON `catalog_makes` (`make`);--> statement-breakpoint
CREATE TABLE `catalog_sources` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`url` text NOT NULL,
	`title` text,
	`retrieved_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `catalog_sources_url_unique` ON `catalog_sources` (`url`);--> statement-breakpoint
CREATE TABLE `catalog_versions` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`make` text NOT NULL,
	`version` text NOT NULL,
	`loaded_at` text NOT NULL,
	`source_file` text NOT NULL,
	`row_count` integer NOT NULL,
	`report` text
);
--> statement-breakpoint
CREATE TABLE `known_issue_sources` (
	`issue_id` text NOT NULL,
	`source_id` text NOT NULL,
	PRIMARY KEY(`issue_id`, `source_id`),
	FOREIGN KEY (`issue_id`) REFERENCES `known_issues`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`source_id`) REFERENCES `catalog_sources`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `known_issues` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`code` text NOT NULL,
	`make` text NOT NULL,
	`models` text NOT NULL,
	`year_from` integer NOT NULL,
	`year_to` integer NOT NULL,
	`powertrain` text NOT NULL,
	`component` text NOT NULL,
	`issue` text NOT NULL,
	`symptoms` text NOT NULL,
	`how_to_check` text NOT NULL,
	`cost_text` text NOT NULL,
	`cost_low_cents` integer,
	`cost_high_cents` integer,
	`severity` text NOT NULL,
	`ref_type` text,
	`ref_id` text,
	`status` text NOT NULL,
	`verified` integer DEFAULT false NOT NULL,
	`notes` text,
	`last_checked_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `known_issues_code_unique` ON `known_issues` (`code`);--> statement-breakpoint
CREATE TABLE `vehicle_generations` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`make` text NOT NULL,
	`model` text NOT NULL,
	`body` text NOT NULL,
	`generation` text NOT NULL,
	`year_from` integer NOT NULL,
	`year_to` integer NOT NULL,
	`engines` text NOT NULL,
	`transmissions` text NOT NULL,
	`trims` text NOT NULL,
	`status` text NOT NULL,
	`source_url` text,
	`last_checked_at` text
);
--> statement-breakpoint
CREATE TABLE `complaints_summary` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`source_url` text,
	`retrieved_at` text,
	`verified` integer DEFAULT false NOT NULL,
	`make` text NOT NULL,
	`model` text NOT NULL,
	`model_year` integer NOT NULL,
	`component` text NOT NULL,
	`count` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `incentives` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`source_url` text,
	`retrieved_at` text,
	`verified` integer DEFAULT false NOT NULL,
	`model` text NOT NULL,
	`trim` text,
	`type` text NOT NULL,
	`amount_cents` integer,
	`rate_bps` integer,
	`region` text,
	`start_date` text,
	`end_date` text,
	`conditions` text
);
--> statement-breakpoint
CREATE TABLE `news_items` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`source` text NOT NULL,
	`title` text NOT NULL,
	`url` text NOT NULL,
	`published_at` text,
	`tags` text,
	`read` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `nissan_models` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`source_url` text,
	`retrieved_at` text,
	`verified` integer DEFAULT false NOT NULL,
	`model` text NOT NULL,
	`model_year` integer NOT NULL,
	`vpic_model_id` integer
);
--> statement-breakpoint
CREATE TABLE `nissan_trims` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`source_url` text,
	`retrieved_at` text,
	`verified` integer DEFAULT false NOT NULL,
	`model` text NOT NULL,
	`model_year` integer NOT NULL,
	`trim` text NOT NULL,
	`drivetrain` text,
	`engine` text,
	`transmission` text,
	`msrp_cents` integer,
	`key_features` text,
	`competitors` text
);
--> statement-breakpoint
CREATE TABLE `recalls` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`source_url` text,
	`retrieved_at` text,
	`verified` integer DEFAULT false NOT NULL,
	`campaign_number` text NOT NULL,
	`make` text NOT NULL,
	`model` text NOT NULL,
	`model_year` integer NOT NULL,
	`component` text,
	`summary` text,
	`consequence` text,
	`remedy` text,
	`park_it` integer,
	`park_outside` integer,
	`over_the_air` integer,
	`report_received_date` text
);
--> statement-breakpoint
CREATE TABLE `comps` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`is_practice` integer DEFAULT false NOT NULL,
	`date_seen` text NOT NULL,
	`source_type` text NOT NULL,
	`url` text,
	`year` integer NOT NULL,
	`make` text DEFAULT 'Nissan' NOT NULL,
	`model` text NOT NULL,
	`trim` text,
	`miles` integer,
	`asking_cents` integer,
	`location_zip` text,
	`use_in_scanner` integer DEFAULT false NOT NULL,
	`notes` text
);
--> statement-breakpoint
CREATE TABLE `cpi_points` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`is_practice` integer DEFAULT false NOT NULL,
	`series_id` text NOT NULL,
	`period` text NOT NULL,
	`value` real NOT NULL
);
--> statement-breakpoint
CREATE TABLE `index_readings` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`is_practice` integer DEFAULT false NOT NULL,
	`series` text NOT NULL,
	`period` text NOT NULL,
	`value` real NOT NULL,
	`mom` real,
	`yoy` real,
	`source_url` text
);
--> statement-breakpoint
CREATE TABLE `market_notes` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`is_practice` integer DEFAULT false NOT NULL,
	`kind` text NOT NULL,
	`period` text,
	`headline` text NOT NULL,
	`source_url` text
);
--> statement-breakpoint
CREATE TABLE `release_calendar` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`series` text NOT NULL,
	`kind` text NOT NULL,
	`release_date` text NOT NULL,
	`tentative` integer DEFAULT false NOT NULL,
	`source_url` text
);
--> statement-breakpoint
CREATE TABLE `buys` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`is_practice` integer DEFAULT false NOT NULL,
	`lead_label` text,
	`buy_date` text NOT NULL,
	`source` text NOT NULL,
	`year` integer NOT NULL,
	`make` text DEFAULT 'Nissan' NOT NULL,
	`model` text NOT NULL,
	`trim` text,
	`miles` integer,
	`vin` text,
	`condition_grade` real,
	`offer_cents` integer,
	`offer_expires_on` text,
	`paid_cents` integer,
	`recon_estimate_cents` integer,
	`disposition` text DEFAULT 'pending' NOT NULL,
	`retail_sold_date` text,
	`retail_price_cents` integer,
	`front_gross_cents` integer,
	`days_to_sale` integer,
	`buy_credited` integer DEFAULT false NOT NULL,
	`pay_posted` integer DEFAULT false NOT NULL,
	`notes` text
);
--> statement-breakpoint
CREATE TABLE `daily_counts` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`is_practice` integer DEFAULT false NOT NULL,
	`day` text NOT NULL,
	`buys` integer DEFAULT 0 NOT NULL,
	`leads_answered` integer DEFAULT 0 NOT NULL,
	`flipped` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `funnel_weeks` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`is_practice` integer DEFAULT false NOT NULL,
	`week_start` text NOT NULL,
	`unique_assigned` integer DEFAULT 0 NOT NULL,
	`duplicates` integer DEFAULT 0 NOT NULL,
	`unusable` integer DEFAULT 0 NOT NULL,
	`contacted` integer DEFAULT 0 NOT NULL,
	`booked` integer DEFAULT 0 NOT NULL,
	`shown` integer DEFAULT 0 NOT NULL,
	`appraised` integer DEFAULT 0 NOT NULL,
	`approved` integer DEFAULT 0 NOT NULL,
	`purchased` integer DEFAULT 0 NOT NULL,
	`paid_credits` integer DEFAULT 0 NOT NULL,
	`replacement_deliveries` integer DEFAULT 0 NOT NULL,
	`trades` integer DEFAULT 0 NOT NULL,
	`approval_delay_hours` real,
	`minutes_per_purchase` integer,
	`try_next_week` text
);
--> statement-breakpoint
CREATE TABLE `lost_reasons` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`is_practice` integer DEFAULT false NOT NULL,
	`week_start` text NOT NULL,
	`reason` text NOT NULL,
	`other` text,
	`count` integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `pay_scenarios` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`is_practice` integer DEFAULT false NOT NULL,
	`name` text,
	`inputs` text NOT NULL,
	`outputs` text NOT NULL,
	`reason` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `wins` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`is_practice` integer DEFAULT false NOT NULL,
	`happened_on` text NOT NULL,
	`text` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `case_items` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`case_id` text NOT NULL,
	`section` integer NOT NULL,
	`item` text NOT NULL,
	`result` text DEFAULT 'todo' NOT NULL,
	`note` text,
	`data` text,
	FOREIGN KEY (`case_id`) REFERENCES `cases`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `case_photos` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`case_id` text NOT NULL,
	`case_item_id` text,
	`local_path` text NOT NULL,
	FOREIGN KEY (`case_id`) REFERENCES `cases`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `cases` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`is_practice` integer DEFAULT false NOT NULL,
	`label` text NOT NULL,
	`year` integer NOT NULL,
	`make` text DEFAULT 'Nissan' NOT NULL,
	`model` text NOT NULL,
	`trim` text,
	`miles` integer,
	`vin` text,
	`status` text DEFAULT 'open' NOT NULL,
	`offer_cents` integer,
	`offer_expires_on` text,
	`expected_retail_cents` integer,
	`expected_wholesale_cents` integer,
	`max_buy_cents` integer,
	`verdict` text,
	`verdict_reason` text
);
--> statement-breakpoint
CREATE TABLE `recon_lines` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`case_id` text NOT NULL,
	`description` text NOT NULL,
	`amount_cents` integer NOT NULL,
	FOREIGN KEY (`case_id`) REFERENCES `cases`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `walkaway_rules` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`rule` text NOT NULL,
	`better_move` text NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `library_links` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`title` text NOT NULL,
	`url` text,
	`type` text NOT NULL,
	`topic` text NOT NULL,
	`notes` text
);
--> statement-breakpoint
CREATE TABLE `milestones` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`sort_order` integer NOT NULL,
	`title` text NOT NULL,
	`target` integer,
	`progress` integer DEFAULT 0 NOT NULL,
	`done` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `quiz_attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`is_practice` integer DEFAULT false NOT NULL,
	`question_id` text NOT NULL,
	`answered_on` text NOT NULL,
	`correct` integer NOT NULL,
	`next_due_on` text,
	FOREIGN KEY (`question_id`) REFERENCES `quiz_questions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `quiz_questions` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`question` text NOT NULL,
	`answer` text NOT NULL,
	`choices` text NOT NULL,
	`topic` text NOT NULL,
	`source_url` text,
	`verified` integer DEFAULT false NOT NULL,
	`is_example` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `store_profile` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`key` text NOT NULL,
	`value` text DEFAULT '?' NOT NULL,
	`verified` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `templates` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`type` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`is_example` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `victor_questions` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`sort_order` integer NOT NULL,
	`question` text NOT NULL,
	`status` text DEFAULT 'not_asked' NOT NULL,
	`answer` text
);
--> statement-breakpoint
CREATE TABLE `brand_configs` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`key` text NOT NULL,
	`name` text NOT NULL,
	`enabled` integer DEFAULT false NOT NULL,
	`config` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `brand_configs_key_unique` ON `brand_configs` (`key`);--> statement-breakpoint
CREATE TABLE `dealer_listings` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`dealer_id` text NOT NULL,
	`vin` text NOT NULL,
	`condition` text,
	`year` integer,
	`model` text,
	`trim` text,
	`price_cents` integer,
	`msrp_cents` integer,
	`first_seen_at` text,
	`last_seen_at` text,
	`missed_crawls` integer DEFAULT 0 NOT NULL,
	`removed` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `dealers` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`brand_config_id` text,
	`name` text NOT NULL,
	`domain` text,
	`city` text,
	`state` text,
	`crawl_status` text DEFAULT 'not_started' NOT NULL,
	`blocked_reason` text
);
--> statement-breakpoint
CREATE TABLE `evaluations` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`is_practice` integer DEFAULT false NOT NULL,
	`run_list_item_id` text,
	`verdict` text,
	`score` real,
	`max_bid_cents` integer,
	`inputs` text,
	`reason` text
);
--> statement-breakpoint
CREATE TABLE `findability_reports` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`domain` text NOT NULL,
	`score` integer,
	`checks` text,
	`fix_list` text
);
--> statement-breakpoint
CREATE TABLE `mapping_templates` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`mapping` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `market_snapshots` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`is_practice` integer DEFAULT false NOT NULL,
	`taken_at` text NOT NULL,
	`source` text NOT NULL,
	`query` text,
	`result` text
);
--> statement-breakpoint
CREATE TABLE `page_snapshots` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`url` text NOT NULL,
	`taken_at` text NOT NULL,
	`local_path` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `price_history` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`listing_id` text NOT NULL,
	`observed_at` text NOT NULL,
	`price_cents` integer,
	`change` text
);
--> statement-breakpoint
CREATE TABLE `review_queue` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`kind` text NOT NULL,
	`payload` text NOT NULL,
	`evidence` text,
	`status` text DEFAULT 'open' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `run_list_items` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`is_practice` integer DEFAULT false NOT NULL,
	`run_list_id` text NOT NULL,
	`lane` text,
	`run_no` text,
	`vin` text,
	`year` integer,
	`make` text,
	`model` text,
	`trim` text,
	`miles` integer,
	`grade` real,
	`announcements` text,
	`mmr_cents` integer,
	FOREIGN KEY (`run_list_id`) REFERENCES `run_lists`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `run_lists` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`is_practice` integer DEFAULT false NOT NULL,
	`name` text NOT NULL,
	`auction` text,
	`sale_date` text,
	`upload_id` text
);
--> statement-breakpoint
CREATE TABLE `uploads` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`kind` text NOT NULL,
	`file_name` text NOT NULL,
	`row_count` integer,
	`dropped_columns` text,
	`report` text
);
--> statement-breakpoint
CREATE TABLE `vehicles_sold` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text DEFAULT 'brian' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`is_practice` integer DEFAULT false NOT NULL,
	`upload_id` text,
	`stock_no` text,
	`vin` text,
	`year` integer,
	`make` text,
	`model` text,
	`trim` text,
	`miles` integer,
	`list_price_cents` integer,
	`sold_price_cents` integer,
	`cost_cents` integer,
	`list_date` text,
	`sold_date` text,
	`front_gross_cents` integer
);
