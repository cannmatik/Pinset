-- Pinset Mail (Resend Inbound + Auto-Forward + Admin Outbound) tables

CREATE TABLE IF NOT EXISTS pinset_mail_aliases (
  address text PRIMARY KEY,
  display_name text NOT NULL DEFAULT '',
  role_label text NOT NULL DEFAULT '',
  forward_to text NOT NULL DEFAULT 'pinsetmantar@gmail.com',
  forward_enabled boolean NOT NULL DEFAULT true,
  can_send boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pinset_mail_messages (
  id bigserial PRIMARY KEY,
  direction text NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  resend_email_id text UNIQUE,
  in_reply_to text,
  mailbox_address text NOT NULL,
  from_email text NOT NULL,
  to_emails text[] NOT NULL DEFAULT '{}',
  reply_to text,
  subject text NOT NULL DEFAULT '',
  body_html text,
  body_text text,
  status text NOT NULL DEFAULT 'received',
  forwarded_to text,
  forward_resend_id text,
  error_message text,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_event_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS pinset_mail_messages_created_at_idx
  ON pinset_mail_messages (created_at DESC);

CREATE INDEX IF NOT EXISTS pinset_mail_messages_mailbox_created_idx
  ON pinset_mail_messages (mailbox_address, created_at DESC);

CREATE INDEX IF NOT EXISTS pinset_mail_messages_direction_created_idx
  ON pinset_mail_messages (direction, created_at DESC);

CREATE TABLE IF NOT EXISTS pinset_mail_webhook_events (
  id bigserial PRIMARY KEY,
  svix_id text UNIQUE NOT NULL,
  event_type text NOT NULL,
  resend_email_id text,
  recipient_email text,
  payload jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO pinset_mail_aliases (
  address,
  display_name,
  role_label,
  forward_to,
  forward_enabled,
  can_send,
  is_active
) VALUES
  ('info@pinsetmantar.com', 'Pinset Mantar', 'Genel & İşbirliği', 'pinsetmantar@gmail.com', true, true, true),
  ('can@pinsetmantar.com', 'Can Matik', 'Kurucu Ortak', 'pinsetmantar@gmail.com', true, true, true),
  ('dogac@pinsetmantar.com', 'Doğaç Berk Erenoğlu', 'Kurucu Ortak', 'pinsetmantar@gmail.com', true, true, true),
  ('sude@pinsetmantar.com', 'Sude Erenoğlu', 'Kurucu Ortak', 'pinsetmantar@gmail.com', true, true, true)
ON CONFLICT (address) DO NOTHING;
