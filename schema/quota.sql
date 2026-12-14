-- Grand livre 70/30. Montants en centimes d'euro.
-- L'encaissé est l'assiette officielle. L'engagé est le pipe facturé non encore payé.
-- La clé (invoice_id, kind) rend l'émission et l'encaissement idempotents.

CREATE TABLE entities (
  id TEXT PRIMARY KEY CHECK (id IN ('IRIS', 'GREENWAVE')),
  legal_name TEXT NOT NULL,
  siret TEXT NOT NULL DEFAULT '',
  sap_agreement TEXT NOT NULL DEFAULT '',
  rc_insurer TEXT NOT NULL DEFAULT '',
  rc_policy TEXT NOT NULL DEFAULT '',
  invoice_mentions TEXT NOT NULL DEFAULT ''
);

CREATE TABLE dossiers (
  id TEXT PRIMARY KEY,
  phase TEXT NOT NULL,
  scenario TEXT,
  customer_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE dossier_lines (
  id TEXT PRIMARY KEY,
  dossier_id TEXT NOT NULL REFERENCES dossiers(id),
  label TEXT NOT NULL,
  amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0),
  nature TEXT NOT NULL CHECK (nature IN ('SAP', 'NON_SAP')),
  role TEXT NOT NULL CHECK (role IN ('prestation', 'dechets', 'frais')),
  entity_id TEXT REFERENCES entities(id),
  guard TEXT NOT NULL CHECK (guard IN ('OK', 'APPROCHE', 'BLOQUE'))
);

CREATE TABLE invoices (
  id TEXT PRIMARY KEY,
  dossier_id TEXT NOT NULL REFERENCES dossiers(id),
  entity_id TEXT NOT NULL REFERENCES entities(id),
  number TEXT NOT NULL,
  amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0),
  payment_status TEXT NOT NULL CHECK (payment_status IN ('EN_ATTENTE', 'PAYEE')),
  issued_on TEXT NOT NULL
);

CREATE TABLE annual_counters (
  entity_id TEXT NOT NULL REFERENCES entities(id),
  year INTEGER NOT NULL,
  ca_sap_encaisse_cents INTEGER NOT NULL DEFAULT 0 CHECK (ca_sap_encaisse_cents >= 0),
  ca_non_sap_encaisse_cents INTEGER NOT NULL DEFAULT 0 CHECK (ca_non_sap_encaisse_cents >= 0),
  ca_sap_engage_cents INTEGER NOT NULL DEFAULT 0 CHECK (ca_sap_engage_cents >= 0),
  ca_non_sap_engage_cents INTEGER NOT NULL DEFAULT 0 CHECK (ca_non_sap_engage_cents >= 0),
  PRIMARY KEY (entity_id, year)
);

CREATE TABLE ledger_entries (
  id TEXT PRIMARY KEY,
  invoice_id TEXT NOT NULL REFERENCES invoices(id),
  entity_id TEXT NOT NULL REFERENCES entities(id),
  year INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('engage', 'encaisse', 'extourne')),
  sap_cents INTEGER NOT NULL CHECK (sap_cents >= 0),
  non_sap_cents INTEGER NOT NULL CHECK (non_sap_cents >= 0),
  created_at TEXT NOT NULL,
  UNIQUE (invoice_id, kind)
);
