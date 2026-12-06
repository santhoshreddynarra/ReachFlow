ALTER TABLE campaigns
  ADD COLUMN subject TEXT,
  ADD COLUMN body TEXT;

ALTER TABLE campaigns
  DROP CONSTRAINT campaigns_status_check,
  ADD CONSTRAINT campaigns_status_check
    CHECK (status IN ('draft', 'scheduled', 'active', 'paused', 'completed', 'archived')),
  ADD CONSTRAINT campaigns_subject_nonempty_check
    CHECK (subject IS NULL OR length(btrim(subject)) BETWEEN 1 AND 200),
  ADD CONSTRAINT campaigns_body_nonempty_check
    CHECK (body IS NULL OR length(btrim(body)) BETWEEN 1 AND 50000);

CREATE INDEX campaigns_user_created_at_idx
  ON campaigns (user_id, created_at DESC);

CREATE INDEX campaign_recipients_campaign_created_at_idx
  ON campaign_recipients (campaign_id, created_at DESC);
