CREATE TABLE IF NOT EXISTS demo.br_workspace (
 workspace text NOT NULL,
 id text NOT NULL,
 payload jsonb NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL DEFAULT now()+interval '24 hours',
 PRIMARY KEY(workspace,id)
);
ALTER TABLE demo.br_workspace ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON demo.br_workspace FROM PUBLIC;
