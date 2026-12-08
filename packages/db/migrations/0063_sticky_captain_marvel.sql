-- Add the optional capacity widget without altering saved layouts or exceeding widget limits.
-- A full page (or database) keeps its existing configuration; the user can add the widget later.
INSERT INTO `page_widgets` (`page_id`, `type`, `name`, `config`, `version`, `connection_id`, `position`, `size`)
SELECT candidates.`id`, 'summary-capacity', '', '{}', 1, NULL,
  (SELECT COALESCE(MAX(w.`position`), -1) + 1 FROM `page_widgets` w WHERE w.`page_id` = candidates.`id`),
  'normal'
FROM (
  SELECT p.`id`, ROW_NUMBER() OVER (ORDER BY p.`position`, p.`id`) AS `ordinal`
  FROM `pages` p
  WHERE (SELECT COUNT(*) FROM `page_widgets` w WHERE w.`page_id` = p.`id`) < 40
    AND NOT EXISTS (SELECT 1 FROM `page_widgets` w WHERE w.`page_id` = p.`id` AND w.`type` = 'summary-capacity')
) candidates
WHERE candidates.`ordinal` <= MAX(0, 500 - (SELECT COUNT(*) FROM `page_widgets`));
