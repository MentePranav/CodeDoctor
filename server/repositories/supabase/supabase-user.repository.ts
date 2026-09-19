import type { SupabaseClient } from "@supabase/supabase-js";
import type { IUserRepository } from "@/server/repositories/user.repository";
import type { User, UserRole } from "@/types/auth";
import { AppError } from "@/server/errors";

export interface DatabaseProfileRow {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export function mapProfileRowToDomain(row: DatabaseProfileRow, email: string | null = null): User {
  return {
    id: row.id,
    email,
    phone: null,
    authProvider: "email",
    role: row.role,
    displayName: row.display_name,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export class SupabaseUserRepository implements IUserRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async findById(id: string): Promise<User | null> {
    const { data, error } = await this.supabase
      .from("profiles")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      throw new AppError(`Failed to fetch user profile: ${error.message}`, 500, "DATABASE_ERROR");
    }

    return data ? mapProfileRowToDomain(data as DatabaseProfileRow) : null;
  }

  async findByEmail(_email: string): Promise<User | null> {
    // Note: Email lookup is managed via Supabase Auth Admin.
    // In public profiles table, users are referenced strictly by UUID id.
    return null;
  }

  async create(user: Omit<User, "createdAt" | "updatedAt">): Promise<User> {
    const { data, error } = await this.supabase
      .from("profiles")
      .insert({
        id: user.id,
        display_name: user.displayName,
        role: user.role,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError(
        `Failed to create user profile: ${error?.message || "Unknown error"}`,
        500,
        "DATABASE_ERROR"
      );
    }

    return mapProfileRowToDomain(data as DatabaseProfileRow, user.email);
  }

  async update(id: string, updates: Partial<Omit<User, "id" | "createdAt">>): Promise<User> {
    const { data, error } = await this.supabase
      .from("profiles")
      .update({
        display_name: updates.displayName,
        role: updates.role,
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError(
        `Failed to update user profile: ${error?.message || "Unknown error"}`,
        500,
        "DATABASE_ERROR"
      );
    }

    return mapProfileRowToDomain(data as DatabaseProfileRow);
  }
}
