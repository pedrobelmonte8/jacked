import * as Crypto from "expo-crypto";
import * as SQLite from "expo-sqlite";

export interface User {
  id: number;
  name: string;
  email: string;
}

interface UserRow extends User {
  password_hash: string;
}

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync("jacked.db");
      await db.execAsync(`
        PRAGMA foreign_keys = ON;
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS session (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          user_id INTEGER NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS user_favorite_exercises (
          user_id INTEGER NOT NULL,
          exercise_id TEXT NOT NULL,
          created_at TEXT NOT NULL,
          PRIMARY KEY (user_id, exercise_id),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
      `);
      return db;
    })();
  }
  return dbPromise;
}

async function hashPassword(password: string, salt?: string): Promise<string> {
  const usedSalt = salt ?? Crypto.randomUUID();
  const digest = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${usedSalt}:${password}`,
  );
  return `${usedSalt}:${digest}`;
}

async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const [salt] = storedHash.split(":");
  if (!salt) return false;
  const candidate = await hashPassword(password, salt);
  return candidate === storedHash;
}

async function setSession(db: SQLite.SQLiteDatabase, userId: number): Promise<void> {
  await db.runAsync(
    "INSERT OR REPLACE INTO session (id, user_id) VALUES (1, ?)",
    userId,
  );
}

export async function registerUser(
  name: string,
  email: string,
  password: string,
): Promise<User> {
  const db = await getDb();
  const normalizedEmail = email.trim().toLowerCase();
  const trimmedName = name.trim();

  const existing = await db.getFirstAsync<{ id: number }>(
    "SELECT id FROM users WHERE email = ?",
    normalizedEmail,
  );
  if (existing) {
    throw new Error("Ya existe una cuenta con ese correo electrónico.");
  }

  const passwordHash = await hashPassword(password);
  const result = await db.runAsync(
    "INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)",
    trimmedName,
    normalizedEmail,
    passwordHash,
    new Date().toISOString(),
  );

  const userId = result.lastInsertRowId;
  await setSession(db, userId);

  return { id: userId, name: trimmedName, email: normalizedEmail };
}

export async function loginUser(email: string, password: string): Promise<User> {
  const db = await getDb();
  const normalizedEmail = email.trim().toLowerCase();

  const row = await db.getFirstAsync<UserRow>(
    "SELECT id, name, email, password_hash FROM users WHERE email = ?",
    normalizedEmail,
  );

  if (!row || !(await verifyPassword(password, row.password_hash))) {
    throw new Error("Correo o contraseña incorrectos.");
  }

  await setSession(db, row.id);
  return { id: row.id, name: row.name, email: row.email };
}

export async function getCurrentUser(): Promise<User | null> {
  const db = await getDb();
  const user = await db.getFirstAsync<User>(
    `SELECT u.id, u.name, u.email
     FROM session s
     JOIN users u ON u.id = s.user_id
     WHERE s.id = 1`,
  );
  return user ?? null;
}

export async function logoutUser(): Promise<void> {
  const db = await getDb();
  await db.runAsync("DELETE FROM session WHERE id = 1");
}

export async function getUserFavoriteExerciseIds(userId: number): Promise<string[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ exercise_id: string }>(
    `SELECT exercise_id
     FROM user_favorite_exercises
     WHERE user_id = ?
     ORDER BY created_at DESC`,
    userId,
  );
  return rows.map((row) => row.exercise_id);
}

export async function addUserFavoriteExercise(
  userId: number,
  exerciseId: string,
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR IGNORE INTO user_favorite_exercises (user_id, exercise_id, created_at)
     VALUES (?, ?, ?)`,
    userId,
    exerciseId,
    new Date().toISOString(),
  );
}

export async function removeUserFavoriteExercise(
  userId: number,
  exerciseId: string,
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `DELETE FROM user_favorite_exercises
     WHERE user_id = ? AND exercise_id = ?`,
    userId,
    exerciseId,
  );
}
