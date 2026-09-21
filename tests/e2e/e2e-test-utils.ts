import { vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface MockStore {
  submissions: Map<string, Record<string, unknown>>;
  diagnoses: Map<string, Record<string, unknown>>;
  hints: Map<string, Record<string, unknown>>;
  learning_events: Array<Record<string, unknown>>;
  user_topic_mastery: Map<string, Record<string, unknown>>;
}

export function createE2EMockStore(): MockStore {
  return {
    submissions: new Map(),
    diagnoses: new Map(),
    hints: new Map(),
    learning_events: [],
    user_topic_mastery: new Map(),
  };
}

interface MockQueryBuilder {
  select: () => MockQueryBuilder;
  eq: (field: string, val: unknown) => MockQueryBuilder;
  order: () => MockQueryBuilder;
  range: () => MockQueryBuilder;
  insert: (data: unknown) => MockQueryBuilder;
  update: (data: unknown) => MockQueryBuilder;
  upsert: (data: unknown) => MockQueryBuilder;
  then: (resolve: (val: { data: Array<Record<string, unknown>>; error: null }) => void) => void;
  executeList: () => Promise<{ data: Array<Record<string, unknown>>; error: null }>;
  maybeSingle: () => Promise<{ data: Record<string, unknown> | null; error: null }>;
  single: () => Promise<{ data: Record<string, unknown> | null; error: { message: string } | null }>;
}

export function createMockSupabaseClient(store: MockStore): SupabaseClient {
  const getTableItems = (table: string): Array<Record<string, unknown>> => {
    if (table === "submissions") return Array.from(store.submissions.values());
    if (table === "diagnoses") return Array.from(store.diagnoses.values());
    if (table === "hints") return Array.from(store.hints.values());
    if (table === "learning_events") return store.learning_events;
    if (table === "user_topic_mastery") return Array.from(store.user_topic_mastery.values());
    return [];
  };

  const saveTableItem = (table: string, item: Record<string, unknown>) => {
    if (table === "submissions") store.submissions.set(item.id as string, item);
    if (table === "diagnoses") store.diagnoses.set(item.id as string, item);
    if (table === "hints") store.hints.set(item.id as string, item);
    if (table === "learning_events") store.learning_events.push(item);
    if (table === "user_topic_mastery") {
      const key = `${item.user_id}:${item.topic_id}`;
      store.user_topic_mastery.set(key, item);
    }
  };

  const createQueryBuilder = (table: string): MockQueryBuilder => {
    const filters: Array<{ field: string; val: unknown }> = [];
    let pendingInsert: Record<string, unknown> | null = null;
    let pendingUpdate: Record<string, unknown> | null = null;
    let pendingUpsert: Record<string, unknown> | null = null;

    const builder: MockQueryBuilder = {
      select: vi.fn(() => builder),
      eq: vi.fn((field: string, val: unknown) => {
        filters.push({ field, val });
        return builder;
      }),
      order: vi.fn(() => builder),
      range: vi.fn(() => builder),
      insert: vi.fn((data: unknown) => {
        pendingInsert = (Array.isArray(data) ? data[0] : data) as Record<string, unknown>;
        return builder;
      }),
      update: vi.fn((data: unknown) => {
        pendingUpdate = data as Record<string, unknown>;
        return builder;
      }),
      upsert: vi.fn((data: unknown) => {
        pendingUpsert = data as Record<string, unknown>;
        return builder;
      }),
      then: (resolve: (val: { data: Array<Record<string, unknown>>; error: null }) => void) => {
        builder.executeList().then(resolve);
      },
      executeList: async () => {
        const items = getTableItems(table);
        const filtered = items.filter((item) =>
          filters.every((f) => item[f.field] === f.val)
        );
        return { data: filtered, error: null };
      },
      maybeSingle: vi.fn(async () => {
        if (pendingInsert) {
          const item: Record<string, unknown> = {
            id: (pendingInsert.id as string) || crypto.randomUUID(),
            created_at: new Date().toISOString(),
            ...pendingInsert,
          };
          saveTableItem(table, item);
          return { data: item, error: null };
        }
        const { data } = await builder.executeList();
        return { data: data[0] || null, error: null };
      }),
      single: vi.fn(async () => {
        if (pendingInsert) {
          const item: Record<string, unknown> = {
            id: (pendingInsert.id as string) || crypto.randomUUID(),
            created_at: new Date().toISOString(),
            ...pendingInsert,
          };
          saveTableItem(table, item);
          return { data: item, error: null };
        }
        if (pendingUpsert) {
          const item: Record<string, unknown> = {
            id: (pendingUpsert.id as string) || crypto.randomUUID(),
            created_at: new Date().toISOString(),
            ...pendingUpsert,
          };
          saveTableItem(table, item);
          return { data: item, error: null };
        }
        if (pendingUpdate) {
          const { data } = await builder.executeList();
          if (!data || data.length === 0) {
            return { data: null, error: { message: "Row not found for update" } };
          }
          const updated = { ...data[0], ...pendingUpdate };
          saveTableItem(table, updated);
          return { data: updated, error: null };
        }
        const { data } = await builder.executeList();
        if (!data || data.length === 0) {
          return { data: null, error: { message: "Row not found" } };
        }
        return { data: data[0], error: null };
      }),
    };

    return builder;
  };

  return {
    from: vi.fn((table: string) => createQueryBuilder(table)),
  } as unknown as SupabaseClient;
}
