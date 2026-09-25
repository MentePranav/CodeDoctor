import type { IUserRepository } from "../user.repository";
import type { User } from "@/types/auth";
import { demoStore } from "./demo-store";

export class DemoUserRepository implements IUserRepository {
  async findById(id: string): Promise<User | null> {
    const user = demoStore.users.get(id);
    return user ? { ...user } : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    for (const u of demoStore.users.values()) {
      if (u.email?.toLowerCase() === email.toLowerCase()) {
        return { ...u };
      }
    }
    return null;
  }

  async create(user: Omit<User, "createdAt" | "updatedAt">): Promise<User> {
    const now = new Date();
    const newUser: User = {
      ...user,
      createdAt: now,
      updatedAt: now,
    };
    demoStore.users.set(newUser.id, newUser);
    return { ...newUser };
  }

  async update(id: string, updates: Partial<Omit<User, "id" | "createdAt">>): Promise<User> {
    const existing = demoStore.users.get(id);
    if (!existing) {
      throw new Error(`User ${id} not found`);
    }
    const updated: User = {
      ...existing,
      ...updates,
      updatedAt: new Date(),
    };
    demoStore.users.set(id, updated);
    return { ...updated };
  }
}
