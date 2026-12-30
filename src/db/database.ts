import * as Crypto from "expo-crypto";
import * as SQLite from "expo-sqlite";

export interface User {
  id: number;
  name: string;
  email: string;
}

export type WorkoutStatus = "completed" | "planned";

export interface Workout {
  id: string;
  user_id: number;
  date: string;
  name: string | null;
  notes: string | null;
  status: WorkoutStatus;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface WorkoutExercise {
  id: string;
  workout_id: string;
  exercise_id: string;
  order_index: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface WorkoutSet {
  id: string;
  workout_exercise_id: string;
  set_number: number;
  reps: number | null;
  weight: number | null;
  duration_seconds: number | null;
  distance_meters: number | null;
  completed: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface WorkoutExerciseWithSets extends WorkoutExercise {
  sets: WorkoutSet[];
}

export interface WorkoutWithExercises extends Workout {
  exercise_ids: string[];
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
        CREATE TABLE IF NOT EXISTS workouts (
          id TEXT PRIMARY KEY NOT NULL,
          user_id INTEGER NOT NULL,
          date TEXT NOT NULL,
          name TEXT,
          notes TEXT,
          status TEXT NOT NULL DEFAULT 'completed',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          deleted_at TEXT,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_workouts_date ON workouts(date);
        CREATE INDEX IF NOT EXISTS idx_workouts_user_date ON workouts(user_id, date);
        CREATE TABLE IF NOT EXISTS workout_exercises (
          id TEXT PRIMARY KEY NOT NULL,
          workout_id TEXT NOT NULL,
          exercise_id TEXT NOT NULL,
          order_index INTEGER NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          deleted_at TEXT,
          FOREIGN KEY (workout_id) REFERENCES workouts(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_workout_exercises_workout ON workout_exercises(workout_id);
        CREATE TABLE IF NOT EXISTS workout_sets (
          id TEXT PRIMARY KEY NOT NULL,
          workout_exercise_id TEXT NOT NULL,
          set_number INTEGER NOT NULL,
          reps INTEGER,
          weight REAL,
          duration_seconds INTEGER,
          distance_meters REAL,
          completed INTEGER DEFAULT 1,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          deleted_at TEXT,
          FOREIGN KEY (workout_exercise_id) REFERENCES workout_exercises(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_workout_sets_exercise ON workout_sets(workout_exercise_id);
      `);
      const workoutCols = await db.getAllAsync<{ name: string }>(
        "PRAGMA table_info(workouts)",
      );
      if (!workoutCols.some((c) => c.name === "status")) {
        await db.execAsync(
          "ALTER TABLE workouts ADD COLUMN status TEXT NOT NULL DEFAULT 'completed';",
        );
      }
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

export async function getWorkoutsByUser(userId: number): Promise<Workout[]> {
  const db = await getDb();
  return db.getAllAsync<Workout>(
    `SELECT id, user_id, date, name, notes, status, created_at, updated_at, deleted_at
     FROM workouts
     WHERE user_id = ? AND deleted_at IS NULL
     ORDER BY date DESC, created_at DESC`,
    userId,
  );
}

export async function getWorkoutsWithExercisesByUser(
  userId: number,
): Promise<WorkoutWithExercises[]> {
  const db = await getDb();
  const workouts = await getWorkoutsByUser(userId);
  if (workouts.length === 0) return [];

  const rows = await db.getAllAsync<{ workout_id: string; exercise_id: string }>(
    `SELECT we.workout_id, we.exercise_id
     FROM workout_exercises we
     JOIN workouts w ON w.id = we.workout_id
     WHERE w.user_id = ? AND w.deleted_at IS NULL AND we.deleted_at IS NULL
     ORDER BY we.order_index ASC`,
    userId,
  );

  const byWorkout = new Map<string, string[]>();
  for (const row of rows) {
    const list = byWorkout.get(row.workout_id) ?? [];
    list.push(row.exercise_id);
    byWorkout.set(row.workout_id, list);
  }

  return workouts.map((w) => ({
    ...w,
    exercise_ids: byWorkout.get(w.id) ?? [],
  }));
}

export const DEFAULT_WORKOUT_NAME = "Entrenamiento";

export async function createWorkout(
  userId: number,
  date: string,
  name?: string,
  notes?: string,
  status: WorkoutStatus = "completed",
): Promise<Workout> {
  const db = await getDb();
  const id = Crypto.randomUUID();
  const now = new Date().toISOString();
  const cleanName = name?.trim() || DEFAULT_WORKOUT_NAME;
  const cleanNotes = notes?.trim() ? notes.trim() : null;

  await db.runAsync(
    `INSERT INTO workouts (id, user_id, date, name, notes, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    userId,
    date,
    cleanName,
    cleanNotes,
    status,
    now,
    now,
  );

  return {
    id,
    user_id: userId,
    date,
    name: cleanName,
    notes: cleanNotes,
    status,
    created_at: now,
    updated_at: now,
    deleted_at: null,
  };
}

export async function updateWorkoutStatus(
  workoutId: string,
  status: WorkoutStatus,
): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE workouts
     SET status = ?, updated_at = ?
     WHERE id = ?`,
    status,
    now,
    workoutId,
  );
}

export async function updateWorkoutName(
  workoutId: string,
  name: string,
): Promise<string> {
  const db = await getDb();
  const now = new Date().toISOString();
  const cleanName = name.trim() || DEFAULT_WORKOUT_NAME;
  await db.runAsync(
    `UPDATE workouts
     SET name = ?, updated_at = ?
     WHERE id = ?`,
    cleanName,
    now,
    workoutId,
  );
  return cleanName;
}

export async function deleteWorkout(workoutId: string): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE workouts
     SET deleted_at = ?, updated_at = ?
     WHERE id = ?`,
    now,
    now,
    workoutId,
  );
}

export async function getWorkoutExercisesWithSets(
  workoutId: string,
): Promise<WorkoutExerciseWithSets[]> {
  const db = await getDb();
  const exercises = await db.getAllAsync<WorkoutExercise>(
    `SELECT id, workout_id, exercise_id, order_index, created_at, updated_at, deleted_at
     FROM workout_exercises
     WHERE workout_id = ? AND deleted_at IS NULL
     ORDER BY order_index ASC`,
    workoutId,
  );

  if (exercises.length === 0) return [];

  const sets = await db.getAllAsync<WorkoutSet>(
    `SELECT ws.id, ws.workout_exercise_id, ws.set_number, ws.reps, ws.weight,
            ws.duration_seconds, ws.distance_meters, ws.completed,
            ws.created_at, ws.updated_at, ws.deleted_at
     FROM workout_sets ws
     JOIN workout_exercises we ON we.id = ws.workout_exercise_id
     WHERE we.workout_id = ? AND ws.deleted_at IS NULL AND we.deleted_at IS NULL
     ORDER BY ws.set_number ASC`,
    workoutId,
  );

  const setsByExercise = new Map<string, WorkoutSet[]>();
  for (const s of sets) {
    const list = setsByExercise.get(s.workout_exercise_id) ?? [];
    list.push(s);
    setsByExercise.set(s.workout_exercise_id, list);
  }

  return exercises.map((ex) => ({
    ...ex,
    sets: setsByExercise.get(ex.id) ?? [],
  }));
}

export async function addExerciseToWorkout(
  workoutId: string,
  exerciseId: string,
): Promise<WorkoutExerciseWithSets> {
  const db = await getDb();
  const maxRow = await db.getFirstAsync<{ max_order: number | null }>(
    `SELECT MAX(order_index) AS max_order
     FROM workout_exercises
     WHERE workout_id = ? AND deleted_at IS NULL`,
    workoutId,
  );
  const orderIndex = (maxRow?.max_order ?? -1) + 1;
  const id = Crypto.randomUUID();
  const now = new Date().toISOString();

  await db.runAsync(
    `INSERT INTO workout_exercises (id, workout_id, exercise_id, order_index, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    id,
    workoutId,
    exerciseId,
    orderIndex,
    now,
    now,
  );

  return {
    id,
    workout_id: workoutId,
    exercise_id: exerciseId,
    order_index: orderIndex,
    created_at: now,
    updated_at: now,
    deleted_at: null,
    sets: [],
  };
}

export async function removeExerciseFromWorkout(
  workoutExerciseId: string,
): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE workout_sets
     SET deleted_at = ?, updated_at = ?
     WHERE workout_exercise_id = ? AND deleted_at IS NULL`,
    now,
    now,
    workoutExerciseId,
  );
  await db.runAsync(
    `UPDATE workout_exercises
     SET deleted_at = ?, updated_at = ?
     WHERE id = ?`,
    now,
    now,
    workoutExerciseId,
  );
}

export async function addWorkoutSet(
  workoutExerciseId: string,
  data: {
    reps?: number | null;
    weight?: number | null;
    durationSeconds?: number | null;
  },
): Promise<WorkoutSet> {
  const db = await getDb();
  const maxRow = await db.getFirstAsync<{ max_set: number | null }>(
    `SELECT MAX(set_number) AS max_set
     FROM workout_sets
     WHERE workout_exercise_id = ? AND deleted_at IS NULL`,
    workoutExerciseId,
  );
  const setNumber = (maxRow?.max_set ?? 0) + 1;
  const id = Crypto.randomUUID();
  const now = new Date().toISOString();
  const reps = data.reps ?? null;
  const weight = data.weight ?? null;
  const durationSeconds = data.durationSeconds ?? null;

  await db.runAsync(
    `INSERT INTO workout_sets (
       id, workout_exercise_id, set_number, reps, weight, duration_seconds,
       distance_meters, completed, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, NULL, 1, ?, ?)`,
    id,
    workoutExerciseId,
    setNumber,
    reps,
    weight,
    durationSeconds,
    now,
    now,
  );

  return {
    id,
    workout_exercise_id: workoutExerciseId,
    set_number: setNumber,
    reps,
    weight,
    duration_seconds: durationSeconds,
    distance_meters: null,
    completed: 1,
    created_at: now,
    updated_at: now,
    deleted_at: null,
  };
}

export async function removeWorkoutSet(setId: string): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE workout_sets
     SET deleted_at = ?, updated_at = ?
     WHERE id = ?`,
    now,
    now,
    setId,
  );
}
