import type { User } from "@/types/auth";

export interface IUserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  create(user: Omit<User, "createdAt" | "updatedAt">): Promise<User>;
  update(id: string, updates: Partial<Omit<User, "id" | "createdAt">>): Promise<User>;
}
