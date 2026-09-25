// scripts/detailed-db-inspection.js
// Read-only inspection script for Supabase PostgreSQL schema and state.
// ZERO write/drop operations.

import nextEnv from '@next/env';
const { loadEnvConfig } = nextEnv;
import { createClient } from '@supabase/supabase-js';

loadEnvConfig(process.cwd());

async function inspect() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const adminKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const adminClient = createClient(url, adminKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const anonClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  console.log('====================================================');
  console.log('CodeDoctor Database Read-Only Inspection Report');
  console.log('====================================================\n');

  // 1. Table Existence & Schema Inspection
  const tables = [
    'profiles',
    'topics',
    'submissions',
    'diagnoses',
    'hints',
    'topic_mastery',
    'topic_prerequisites',
    'learning_events',
  ];

  console.log('--- 1. Table Existence Status ---');
  for (const table of tables) {
    const { data, error } = await adminClient.from(table).select('*').limit(1);
    if (error) {
      console.log(`  ${table}: NOT FOUND (${error.code} - ${error.message})`);
    } else {
      console.log(`  ${table}: EXISTS & ACCESSIBLE (rows queryable)`);
    }
  }

  // 2. Topics Seed Inspection
  console.log('\n--- 2. Topics Seed Records Inspection ---');
  const { data: topics, error: topicsErr } = await adminClient
    .from('topics')
    .select('id, slug, name, category');
  if (topicsErr) {
    console.log(`  Failed to query topics: ${topicsErr.message}`);
  } else {
    console.log(`  Total Topics Found: ${(topics || []).length}`);
    (topics || []).forEach((t) => {
      console.log(`    - [${t.id}] ${t.name} (category: ${t.category})`);
    });
  }

  // 3. Topic Mastery Schema Column Inspection (Migration 1 vs Migration 2)
  console.log('\n--- 3. Topic Mastery Columns Inspection (Migration 1 vs 2) ---');
  const { data: masterySample, error: masteryErr } = await adminClient
    .from('topic_mastery')
    .select('user_id, topic_id, mastery_score, failure_count, confidence_level, recent_trend')
    .limit(1);
  if (masteryErr) {
    console.log(`  Migration 2 columns query error: ${masteryErr.message}`);
    // Check if base Migration 1 columns work
    const { data: baseMastery, error: baseErr } = await adminClient
      .from('topic_mastery')
      .select('user_id, topic_id, mastery_score, evidence_count')
      .limit(1);
    if (baseErr) {
      console.log(`  Base topic_mastery columns query error: ${baseErr.message}`);
    } else {
      console.log('  Base topic_mastery columns (Migration 1): PRESENT');
      console.log('  Enhanced columns (failure_count, etc. from Migration 2): NOT PRESENT');
    }
  } else {
    console.log('  Enhanced columns from Migration 2: PRESENT');
  }

  // 4. RLS Policy Enforcement Check via Anonymous Client
  console.log('\n--- 4. Anonymous Access RLS Policy Check ---');
  // Profiles: should be empty for anon
  const { data: anonProfiles } = await anonClient.from('profiles').select('*');
  console.log(`  Anon access to profiles: ${anonProfiles?.length === 0 ? 'PROTECTED by RLS (0 rows returned)' : 'UNEXPECTED: ' + anonProfiles?.length}`);

  // Submissions: should be empty for anon
  const { data: anonSubmissions } = await anonClient.from('submissions').select('*');
  console.log(`  Anon access to submissions: ${anonSubmissions?.length === 0 ? 'PROTECTED by RLS (0 rows returned)' : 'UNEXPECTED: ' + anonSubmissions?.length}`);

  // Diagnoses: should be empty for anon
  const { data: anonDiagnoses } = await anonClient.from('diagnoses').select('*');
  console.log(`  Anon access to diagnoses: ${anonDiagnoses?.length === 0 ? 'PROTECTED by RLS (0 rows returned)' : 'UNEXPECTED: ' + anonDiagnoses?.length}`);

  // Hints: should be empty for anon
  const { data: anonHints } = await anonClient.from('hints').select('*');
  console.log(`  Anon access to hints: ${anonHints?.length === 0 ? 'PROTECTED by RLS (0 rows returned)' : 'UNEXPECTED: ' + anonHints?.length}`);

  // Topic Mastery: should be empty for anon
  const { data: anonMastery } = await anonClient.from('topic_mastery').select('*');
  console.log(`  Anon access to topic_mastery: ${anonMastery?.length === 0 ? 'PROTECTED by RLS (0 rows returned)' : 'UNEXPECTED: ' + anonMastery?.length}`);

  // Topics: should be public read-only
  const { data: anonTopics } = await anonClient.from('topics').select('id');
  console.log(`  Anon access to topics (public curriculum): ${anonTopics && anonTopics.length > 0 ? 'ACCESSIBLE (' + anonTopics.length + ' topics readable by public)' : 'NOT READABLE'}`);

  console.log('\n====================================================');
  console.log('Inspection Complete');
  console.log('====================================================');
}

inspect().catch((err) => {
  console.error('Inspection failed:', err.message);
  process.exit(1);
});
