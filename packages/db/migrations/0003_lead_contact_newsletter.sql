-- Landing v2: formulário de contato e newsletter viram tipos de lead.
ALTER TYPE lead_type ADD VALUE IF NOT EXISTS 'contact';
ALTER TYPE lead_type ADD VALUE IF NOT EXISTS 'newsletter';
