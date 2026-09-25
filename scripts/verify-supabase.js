// scripts/verify-supabase.js
// Safe Supabase connection and schema verification utility.
// ZERO credentials logged.

import nextEnv from '@next/env';
const { loadEnvConfig } = nextEnv;
import { createClient } from '@supabase/supabase-js';

loadEnvConfig(process.cwd());

async function run() {
  console.log('--- Checking Environment Variable Configuration ---');
  const envStatus = {
    NEXT_PUBLIC_SUPABASE_URL: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && !process.env.NEXT_PUBLIC_SUPABASE_URL.includes('placeholder')),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY && !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY.includes('placeholder')),
    SUPABASE_SERVICE_ROLE_KEY: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY && !process.env.SUPABASE_SERVICE_ROLE_KEY.includes('placeholder')),
    TEST_SUPABASE_URL: Boolean(process.env.TEST_SUPABASE_URL && !process.env.TEST_SUPABASE_URL.includes('placeholder')),
    TEST_SUPABASE_ANON_KEY: Boolean(process.env.TEST_SUPABASE_ANON_KEY && !process.env.TEST_SUPABASE_ANON_KEY.includes('placeholder')),
    TEST_SUPABASE_SERVICE_ROLE_KEY: Boolean(process.env.TEST_SUPABASE_SERVICE_ROLE_KEY && !process.env.TEST_SUPABASE_SERVICE_ROLE_KEY.includes('placeholder')),
  };

  for (const [k, v] of Object.entries(envStatus)) {
    console.log(`  ${k}: ${v ? 'CONFIGURED' : 'NOT CONFIGURED'}`);
  }

  const hasAppConfig = envStatus.NEXT_PUBLIC_SUPABASE_URL && envStatus.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!hasAppConfig) {
    console.log('\n[BLOCKED] Supabase public credentials are not configured in .env.local.');
    return;
  }

  console.log('\n--- Testing Supabase API & Database Tables ---');
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const tablesToCheck = [
      'profiles',
      'topics',
      'submissions',
      'diagnoses',
      'hints',
      'topic_mastery',
      'topic_prerequisites',
      'learning_events',
    ];

    for (const table of tablesToCheck) {
      const { data, error } = await client.from(table).select('*').limit(1);
      if (error) {
        console.log(`  Table [${table}]: ERROR (${error.code || 'ERR'} - ${error.message})`);
      } else {
        console.log(`  Table [${table}]: OK (Accessible)`);
      }
    }

    // Check topics seed data
    const { data: topicsData, error: topicsError } = await client.from('topics').select('id, name');
    if (topicsError) {
      console.log(`  Topics Seed Check: FAILED (${topicsError.message})`);
    } else {
      console.log(`  Topics Seed Check: OK (${(topicsData || []).length} topics found)`);
    }
  } catch (err) {
    console.log(`  Connection error: ${err.message}`);
  }
}

run().catch((e) => {
  console.error('Fatal verification error:', e.message);
  process.exit(1);
});
