ALTER TABLE leads
  ADD COLUMN first_name TEXT,
  ADD COLUMN last_name TEXT,
  ADD COLUMN industry TEXT,
  ADD COLUMN location TEXT,
  ADD COLUMN status TEXT NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'contacted', 'replied', 'qualified', 'unqualified'));

UPDATE leads
SET first_name = split_part(btrim(name), ' ', 1),
    last_name = NULLIF(
      btrim(substring(btrim(name) FROM length(split_part(btrim(name), ' ', 1)) + 1)),
      ''
    );

CREATE INDEX leads_user_created_at_idx ON leads (user_id, created_at DESC);
