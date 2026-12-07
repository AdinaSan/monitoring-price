-- BE-2.20 (Q-41): порога покрытия PI нет — параметр удаляется из уже созданных баз.
DELETE FROM "system_parameters" WHERE "key" = 'pi_coverage_threshold_percent';
