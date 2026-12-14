-- 2026-12-14: Brian's store (Victor) approved AI use. Switch the saved settings to real records once.
-- A fresh database has no settings row yet and simply uses the new defaults.
INSERT INTO `settings_audit` (`id`, `tenant_id`, `created_at`, `updated_at`, `changed_by`, `path`, `old_value`, `new_value`)
SELECT lower(hex(randomblob(16))), 'brian', strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now'), 'brian',
  'general.storeAiApproved', json_extract(`value`, '$.general.storeAiApproved'), 'true'
FROM `settings` ORDER BY `created_at` DESC LIMIT 1;
--> statement-breakpoint
UPDATE `settings` SET `value` = json_set(`value`, '$.general.storeAiApproved', json('true'), '$.general.practiceMode', json('false'))
WHERE `id` = (SELECT `id` FROM `settings` ORDER BY `created_at` DESC LIMIT 1);
