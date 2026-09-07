export function createSchema(db) {
  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL,
      is_active INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS senator_profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id),
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      uark_email TEXT NOT NULL,
      constituency TEXT NOT NULL,
      senate_role TEXT NOT NULL,
      term TEXT NOT NULL,
      active_status TEXT NOT NULL,
      voting_eligible INTEGER NOT NULL,
      profile_confirmed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS committees (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      chair_senator_profile_id TEXT REFERENCES senator_profiles(id),
      is_active INTEGER NOT NULL,
      meeting_time TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS committee_memberships (
      id TEXT PRIMARY KEY,
      senator_profile_id TEXT NOT NULL REFERENCES senator_profiles(id),
      committee_id TEXT NOT NULL REFERENCES committees(id),
      committee_role TEXT NOT NULL,
      confirmation_status TEXT NOT NULL,
      confirmed_at TEXT,
      corrected_by_user_id TEXT REFERENCES users(id),
      correction_reason TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bills (
      id TEXT PRIMARY KEY,
      bill_number TEXT NOT NULL UNIQUE,
      session TEXT NOT NULL,
      title TEXT NOT NULL,
      bill_type TEXT NOT NULL,
      sponsor_senator_profile_id TEXT NOT NULL REFERENCES senator_profiles(id),
      assigned_committee_id TEXT NOT NULL REFERENCES committees(id),
      status TEXT NOT NULL,
      current_revision_id TEXT,
      first_reading_meeting_id TEXT,
      second_reading_meeting_id TEXT,
      committee_report_id TEXT,
      final_result TEXT,
      public_record_published_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bill_revisions (
      id TEXT PRIMARY KEY,
      bill_id TEXT NOT NULL REFERENCES bills(id),
      revision_number INTEGER NOT NULL,
      document_url TEXT NOT NULL,
      plain_english_summary TEXT NOT NULL,
      change_summary TEXT NOT NULL,
      notes_to_reviewers TEXT,
      created_by_user_id TEXT NOT NULL REFERENCES users(id),
      accepted_for_first_reading_at TEXT,
      created_at TEXT NOT NULL,
      UNIQUE (bill_id, revision_number)
    );

    CREATE TABLE IF NOT EXISTS bill_status_events (
      id TEXT PRIMARY KEY,
      bill_id TEXT NOT NULL REFERENCES bills(id),
      from_status TEXT,
      to_status TEXT NOT NULL,
      actor_user_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      notes TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS committee_reports (
      id TEXT PRIMARY KEY,
      bill_id TEXT NOT NULL UNIQUE REFERENCES bills(id),
      committee_id TEXT NOT NULL REFERENCES committees(id),
      meeting_id TEXT REFERENCES meetings(id),
      report_title TEXT NOT NULL,
      recommendation TEXT NOT NULL,
      committee_yes_count INTEGER NOT NULL DEFAULT 0,
      committee_no_count INTEGER NOT NULL DEFAULT 0,
      committee_abstain_count INTEGER NOT NULL DEFAULT 0,
      report_text TEXT NOT NULL,
      amendments_summary TEXT,
      status TEXT NOT NULL,
      submitted_by_user_id TEXT NOT NULL REFERENCES users(id),
      submitted_at TEXT NOT NULL,
      delivered_before_second_reading_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS meetings (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      meeting_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      location TEXT NOT NULL,
      status TEXT NOT NULL,
      agenda_published_at TEXT,
      quorum_required INTEGER NOT NULL,
      senators_present_count INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS agenda_items (
      id TEXT PRIMARY KEY,
      meeting_id TEXT NOT NULL REFERENCES meetings(id),
      bill_id TEXT REFERENCES bills(id),
      section TEXT NOT NULL,
      motion_text TEXT,
      order_index INTEGER NOT NULL,
      status TEXT NOT NULL,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vote_sessions (
      id TEXT PRIMARY KEY,
      meeting_id TEXT NOT NULL REFERENCES meetings(id),
      agenda_item_id TEXT NOT NULL REFERENCES agenda_items(id),
      bill_id TEXT NOT NULL REFERENCES bills(id),
      bill_revision_id TEXT NOT NULL REFERENCES bill_revisions(id),
      committee_report_id TEXT NOT NULL REFERENCES committee_reports(id),
      motion_text TEXT NOT NULL,
      motion_type TEXT NOT NULL,
      status TEXT NOT NULL,
      opened_by_user_id TEXT REFERENCES users(id),
      closed_by_user_id TEXT REFERENCES users(id),
      opened_at TEXT,
      closed_at TEXT,
      timer_seconds INTEGER,
      quorum_required INTEGER NOT NULL,
      quorum_met INTEGER,
      yes_count INTEGER NOT NULL DEFAULT 0,
      no_count INTEGER NOT NULL DEFAULT 0,
      abstain_count INTEGER NOT NULL DEFAULT 0,
      present_count INTEGER NOT NULL DEFAULT 0,
      final_result TEXT,
      published_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vote_records (
      id TEXT PRIMARY KEY,
      vote_session_id TEXT NOT NULL REFERENCES vote_sessions(id),
      senator_profile_id TEXT NOT NULL REFERENCES senator_profiles(id),
      choice TEXT NOT NULL,
      is_current INTEGER NOT NULL,
      submitted_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      corrected_by_user_id TEXT REFERENCES users(id),
      correction_reason TEXT,
      UNIQUE (vote_session_id, senator_profile_id, is_current)
    );

    CREATE TABLE IF NOT EXISTS public_bill_records (
      id TEXT PRIMARY KEY,
      bill_id TEXT NOT NULL UNIQUE REFERENCES bills(id),
      public_status TEXT NOT NULL,
      summary TEXT NOT NULL,
      final_result TEXT,
      vote_session_id TEXT REFERENCES vote_sessions(id),
      published_at TEXT,
      published_by_user_id TEXT REFERENCES users(id),
      last_corrected_at TEXT
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_user_id TEXT NOT NULL,
      action_type TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      old_value TEXT,
      new_value TEXT,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL,
      metadata TEXT NOT NULL DEFAULT '{}'
    );
  `);
}
