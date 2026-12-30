import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Calendar, type DateData, LocaleConfig } from "react-native-calendars";
import { SafeAreaView } from "react-native-safe-area-context";
import type { ExerciseItem } from "../components/AddExerciseModal";
import WorkoutDetailModal from "../components/WorkoutDetailModal";
import exercisesData from "../data/exercises.json";
import {
  createWorkout,
  DEFAULT_WORKOUT_NAME,
  deleteWorkout,
  getWorkoutsWithExercisesByUser,
  updateWorkoutName,
  updateWorkoutStatus,
  type User,
  type WorkoutStatus,
  type WorkoutWithExercises,
} from "../db/database";

const ALL_EXERCISES = (exercisesData as { exercises: ExerciseItem[] }).exercises;
const EXERCISE_NAME_MAP = new Map(
  ALL_EXERCISES.map((ex) => [ex.id, ex.name_es || ex.name_en]),
);

LocaleConfig.locales.es = {
  monthNames: [
    "Enero",
    "Febrero",
    "Marzo",
    "Abril",
    "Mayo",
    "Junio",
    "Julio",
    "Agosto",
    "Septiembre",
    "Octubre",
    "Noviembre",
    "Diciembre",
  ],
  monthNamesShort: [
    "Ene",
    "Feb",
    "Mar",
    "Abr",
    "May",
    "Jun",
    "Jul",
    "Ago",
    "Sep",
    "Oct",
    "Nov",
    "Dic",
  ],
  dayNames: [
    "Domingo",
    "Lunes",
    "Martes",
    "Miércoles",
    "Jueves",
    "Viernes",
    "Sábado",
  ],
  dayNamesShort: ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"],
  today: "Hoy",
};
LocaleConfig.defaultLocale = "es";

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

interface WorkoutsScreenProps {
  user: User;
  onLogout: () => void;
}

export default function WorkoutsScreen({ user, onLogout }: WorkoutsScreenProps) {
  const [selectedDate, setSelectedDate] = useState(getTodayDateString);
  const [workouts, setWorkouts] = useState<WorkoutWithExercises[]>([]);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [createStatus, setCreateStatus] = useState<WorkoutStatus>("completed");
  const [saving, setSaving] = useState(false);
  const [editingWorkout, setEditingWorkout] =
    useState<WorkoutWithExercises | null>(null);
  const [editingName, setEditingName] = useState("");
  const [activeWorkoutId, setActiveWorkoutId] = useState<string | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);

  const loadWorkouts = useCallback(() => {
    return getWorkoutsWithExercisesByUser(user.id)
      .then(setWorkouts)
      .catch(() => setWorkouts([]));
  }, [user.id]);

  const activeWorkout = useMemo(
    () => workouts.find((w) => w.id === activeWorkoutId) ?? null,
    [workouts, activeWorkoutId],
  );

  useEffect(() => {
    loadWorkouts();
  }, [loadWorkouts]);

  const todayDate = getTodayDateString();
  const isFutureDate = selectedDate > todayDate;
  const isTodayOrFuture = selectedDate >= todayDate;

  const overduePlanned = useMemo(
    () =>
      workouts.filter(
        (w) => w.status === "planned" && w.date < todayDate,
      ),
    [workouts, todayDate],
  );

  const markedDates = useMemo(() => {
    const dayFlags = new Map<string, { completed: boolean; planned: boolean }>();

    for (const w of workouts) {
      const current = dayFlags.get(w.date) ?? {
        completed: false,
        planned: false,
      };
      if (w.status === "planned") current.planned = true;
      else current.completed = true;
      dayFlags.set(w.date, current);
    }

    const marks: Record<
      string,
      {
        dots?: { key: string; color: string }[];
        selected?: boolean;
        selectedColor?: string;
      }
    > = {};

    for (const [date, flags] of dayFlags.entries()) {
      const dots: { key: string; color: string }[] = [];
      if (flags.completed) dots.push({ key: "completed", color: "#111827" });
      if (flags.planned) dots.push({ key: "planned", color: "#2563eb" });
      marks[date] = { dots };
    }

    marks[selectedDate] = {
      ...marks[selectedDate],
      selected: true,
      selectedColor: "#111827",
    };

    return marks;
  }, [workouts, selectedDate]);

  const workoutsForSelectedDate = useMemo(
    () => workouts.filter((w) => w.date === selectedDate),
    [workouts, selectedDate],
  );

  const handleOpenCreate = () => {
    setName("");
    setNotes("");
    setCreateStatus(isFutureDate ? "planned" : "completed");
    setIsCreateModalOpen(true);
  };

  const handleCreateWorkout = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const statusToSave: WorkoutStatus = isFutureDate
        ? "planned"
        : isTodayOrFuture
          ? createStatus
          : "completed";
      const created = await createWorkout(
        user.id,
        selectedDate,
        name,
        notes,
        statusToSave,
      );
      setWorkouts((prev) => [{ ...created, exercise_ids: [] }, ...prev]);
      setIsCreateModalOpen(false);
    } catch {
      Alert.alert("Error", "No se pudo guardar el entrenamiento.");
    } finally {
      setSaving(false);
    }
  };

  const handleMarkCompleted = async (workoutId: string) => {
    setWorkouts((prev) =>
      prev.map((w) =>
        w.id === workoutId ? { ...w, status: "completed" } : w,
      ),
    );
    await updateWorkoutStatus(workoutId, "completed").catch(() => {
      loadWorkouts();
    });
  };

  const handleDismissPlanned = async (workoutId: string) => {
    setWorkouts((prev) => prev.filter((w) => w.id !== workoutId));
    await deleteWorkout(workoutId).catch(() => {
      loadWorkouts();
    });
  };

  const handleDeleteWorkout = (workoutId: string) => {
    Alert.alert("Eliminar entrenamiento", "¿Seguro que quieres eliminarlo?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: async () => {
          setWorkouts((prev) => prev.filter((w) => w.id !== workoutId));
          await deleteWorkout(workoutId).catch(() => {
            loadWorkouts();
          });
        },
      },
    ]);
  };

  const handleOpenEditName = (workout: WorkoutWithExercises) => {
    setEditingWorkout(workout);
    setEditingName(workout.name || DEFAULT_WORKOUT_NAME);
  };

  const handleUpdateWorkoutName = async (workoutId: string, newName: string) => {
    const savedName = await updateWorkoutName(workoutId, newName);
    setWorkouts((prev) =>
      prev.map((w) => (w.id === workoutId ? { ...w, name: savedName } : w)),
    );
  };

  const handleSaveEditedName = async () => {
    if (!editingWorkout || saving) return;
    setSaving(true);
    try {
      await handleUpdateWorkoutName(editingWorkout.id, editingName);
      setEditingWorkout(null);
    } catch {
      Alert.alert("Error", "No se pudo actualizar el nombre.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Sesiones</Text>
          <Text style={styles.subtitle}>Hola, {user.name}</Text>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            style={({ pressed }) => [
              styles.bellButton,
              pressed && styles.pressed,
            ]}
            onPress={() => setShowNotifications((prev) => !prev)}
          >
            <Text style={styles.bellIcon}>🔔</Text>
            {overduePlanned.length > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{overduePlanned.length}</Text>
              </View>
            )}
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.logoutButton,
              pressed && styles.pressed,
            ]}
            onPress={onLogout}
          >
            <Text style={styles.logoutText}>Cerrar sesión</Text>
          </Pressable>
        </View>
      </View>

      {showNotifications && (
        <View style={styles.notificationsBox}>
          <View style={styles.notificationsHeader}>
            <Text style={styles.notificationsTitle}>Notificaciones</Text>
            <Pressable onPress={() => setShowNotifications(false)}>
              <Text style={styles.notificationsClose}>Cerrar</Text>
            </Pressable>
          </View>
          {overduePlanned.length === 0 ? (
            <Text style={styles.notificationsEmpty}>
              No tienes notificaciones pendientes.
            </Text>
          ) : (
            <View style={styles.notificationsList}>
              {overduePlanned.map((w) => (
                <View key={w.id} style={styles.notificationItem}>
                  <Text style={styles.notificationText}>
                    La sesión "{w.name || DEFAULT_WORKOUT_NAME}" del {w.date}{" "}
                    ya pasó. ¿La realizaste?
                  </Text>
                  <View style={styles.notificationActions}>
                    <Pressable
                      style={[styles.notifBtn, styles.notifBtnYes]}
                      onPress={() => handleMarkCompleted(w.id)}
                    >
                      <Text style={styles.notifBtnYesText}>Sí, realizada</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.notifBtn, styles.notifBtnNo]}
                      onPress={() => handleDismissPlanned(w.id)}
                    >
                      <Text style={styles.notifBtnNoText}>No, eliminar</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      )}

      <Calendar
        current={selectedDate}
        firstDay={1}
        markingType="multi-dot"
        markedDates={markedDates}
        onDayPress={(day: DateData) => setSelectedDate(day.dateString)}
        theme={{
          backgroundColor: "#ffffff",
          calendarBackground: "#ffffff",
          todayTextColor: "#2563eb",
          arrowColor: "#111827",
          monthTextColor: "#111827",
          textMonthFontWeight: "700",
        }}
        style={styles.calendar}
      />

      <View style={styles.dayBar}>
        <Text style={styles.dayTitle}>{selectedDate}</Text>
        <Pressable
          style={({ pressed }) => [
            styles.addButton,
            isFutureDate && styles.planButton,
            pressed && styles.pressed,
          ]}
          onPress={handleOpenCreate}
        >
          <Text style={styles.addButtonText}>
            {isFutureDate ? "+ Planificar sesión" : "+ Nueva sesión"}
          </Text>
        </Pressable>
      </View>

      <FlatList
        data={workoutsForSelectedDate}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            No hay entrenamientos para este día.
          </Text>
        }
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [styles.card, pressed && styles.pressed]}
            onPress={() => setActiveWorkoutId(item.id)}
          >
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleWrap}>
                <Text style={styles.cardTitle}>
                  {item.name || DEFAULT_WORKOUT_NAME}
                </Text>
                {item.status === "planned" && (
                  <Text style={styles.plannedBadge}>Planificada</Text>
                )}
              </View>
              <View style={styles.cardActions}>
                {item.status === "planned" && (
                  <Pressable
                    style={({ pressed }) => [
                      styles.completeButton,
                      pressed && styles.pressed,
                    ]}
                    onPress={(e) => {
                      e.stopPropagation();
                      handleMarkCompleted(item.id);
                    }}
                  >
                    <Text style={styles.completeText}>Completar</Text>
                  </Pressable>
                )}
                <Pressable
                  style={({ pressed }) => [
                    styles.renameButton,
                    pressed && styles.pressed,
                  ]}
                  onPress={(e) => {
                    e.stopPropagation();
                    handleOpenEditName(item);
                  }}
                >
                  <Text style={styles.renameText}>Nombre</Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [
                    styles.deleteButton,
                    pressed && styles.pressed,
                  ]}
                  onPress={(e) => {
                    e.stopPropagation();
                    handleDeleteWorkout(item.id);
                  }}
                >
                  <Text style={styles.deleteText}>Eliminar</Text>
                </Pressable>
              </View>
            </View>

            {item.notes ? (
              <Text style={styles.cardNotes}>{item.notes}</Text>
            ) : null}

            {item.exercise_ids.length > 0 ? (
              <View style={styles.exercisesList}>
                {item.exercise_ids.map((exerciseId, idx) => (
                  <Text
                    key={`${exerciseId}-${idx}`}
                    style={styles.exerciseLine}
                  >
                    • {EXERCISE_NAME_MAP.get(exerciseId) ?? exerciseId}
                  </Text>
                ))}
              </View>
            ) : (
              <Text style={styles.noExercisesText}>
                Sin ejercicios añadidos
              </Text>
            )}
          </Pressable>
        )}
      />

      {isCreateModalOpen && (
        <Modal
          visible={isCreateModalOpen}
          animationType="slide"
          transparent
          onRequestClose={() => setIsCreateModalOpen(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>
                {isFutureDate
                  ? `Planificar sesión (${selectedDate})`
                  : `Nueva sesión (${selectedDate})`}
              </Text>

              {selectedDate === todayDate && (
                <View style={styles.statusRow}>
                  <Pressable
                    style={[
                      styles.statusChip,
                      createStatus === "completed" && styles.statusChipActive,
                    ]}
                    onPress={() => setCreateStatus("completed")}
                  >
                    <Text
                      style={[
                        styles.statusChipText,
                        createStatus === "completed" &&
                          styles.statusChipTextActive,
                      ]}
                    >
                      Realizada
                    </Text>
                  </Pressable>
                  <Pressable
                    style={[
                      styles.statusChip,
                      createStatus === "planned" && styles.statusChipPlanned,
                    ]}
                    onPress={() => setCreateStatus("planned")}
                  >
                    <Text
                      style={[
                        styles.statusChipText,
                        createStatus === "planned" &&
                          styles.statusChipTextActive,
                      ]}
                    >
                      Planificada
                    </Text>
                  </Pressable>
                </View>
              )}

              <TextInput
                style={styles.input}
                placeholder={`Nombre (por defecto: ${DEFAULT_WORKOUT_NAME})`}
                placeholderTextColor="#9ca3af"
                value={name}
                onChangeText={setName}
              />

              <TextInput
                style={[styles.input, styles.notesInput]}
                placeholder="Notas (opcional)"
                placeholderTextColor="#9ca3af"
                value={notes}
                onChangeText={setNotes}
                multiline
              />

              <View style={styles.modalActions}>
                <Pressable
                  style={({ pressed }) => [
                    styles.cancelButton,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => setIsCreateModalOpen(false)}
                >
                  <Text style={styles.cancelText}>Cancelar</Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [
                    styles.saveButton,
                    pressed && styles.pressed,
                  ]}
                  onPress={handleCreateWorkout}
                  disabled={saving}
                >
                  <Text style={styles.saveText}>
                    {saving ? "Guardando..." : "Guardar"}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      )}

      {editingWorkout && (
        <Modal
          visible={!!editingWorkout}
          animationType="slide"
          transparent
          onRequestClose={() => setEditingWorkout(null)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Cambiar nombre</Text>

              <TextInput
                style={styles.input}
                placeholder={`Nombre (por defecto: ${DEFAULT_WORKOUT_NAME})`}
                placeholderTextColor="#9ca3af"
                value={editingName}
                onChangeText={setEditingName}
                autoFocus
              />

              <View style={styles.modalActions}>
                <Pressable
                  style={({ pressed }) => [
                    styles.cancelButton,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => setEditingWorkout(null)}
                >
                  <Text style={styles.cancelText}>Cancelar</Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [
                    styles.saveButton,
                    pressed && styles.pressed,
                  ]}
                  onPress={handleSaveEditedName}
                  disabled={saving}
                >
                  <Text style={styles.saveText}>
                    {saving ? "Guardando..." : "Guardar"}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      )}
      {activeWorkout && (
        <WorkoutDetailModal
          visible={!!activeWorkout}
          userId={user.id}
          workout={activeWorkout}
          onUpdateName={handleUpdateWorkoutName}
          onClose={() => {
            setActiveWorkoutId(null);
            loadWorkouts();
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: "#111827",
  },
  subtitle: {
    fontSize: 14,
    color: "#6b7280",
    marginTop: 2,
  },
  logoutButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: "#e5e7eb",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  bellButton: {
    position: "relative",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: "#e5e7eb",
  },
  bellIcon: {
    fontSize: 16,
  },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#dc2626",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  badgeText: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "700",
  },
  notificationsBox: {
    marginHorizontal: 20,
    marginBottom: 8,
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    gap: 10,
    elevation: 2,
  },
  notificationsHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  notificationsTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
  },
  notificationsClose: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6b7280",
  },
  notificationsEmpty: {
    fontSize: 13,
    color: "#6b7280",
  },
  notificationsList: {
    gap: 10,
  },
  notificationItem: {
    backgroundColor: "#f9fafb",
    borderRadius: 10,
    padding: 10,
    gap: 8,
  },
  notificationText: {
    fontSize: 13,
    color: "#111827",
    lineHeight: 18,
  },
  notificationActions: {
    flexDirection: "row",
    gap: 8,
  },
  notifBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  notifBtnYes: {
    backgroundColor: "#dcfce7",
  },
  notifBtnYesText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#166534",
  },
  notifBtnNo: {
    backgroundColor: "#fee2e2",
  },
  notifBtnNoText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#b91c1c",
  },
  logoutText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#111827",
  },
  pressed: {
    opacity: 0.75,
  },
  calendar: {
    marginHorizontal: 20,
    marginTop: 4,
    borderRadius: 12,
    overflow: "hidden",
    elevation: 1,
  },
  dayBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 8,
  },
  dayTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },
  addButton: {
    backgroundColor: "#111827",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  planButton: {
    backgroundColor: "#2563eb",
  },
  addButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 24,
    gap: 10,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 14,
    gap: 8,
    elevation: 1,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  cardActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  cardTitleWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },
  plannedBadge: {
    fontSize: 11,
    fontWeight: "700",
    color: "#1d4ed8",
    backgroundColor: "#dbeafe",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  completeButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "#dcfce7",
  },
  completeText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#166534",
  },
  cardNotes: {
    fontSize: 13,
    color: "#6b7280",
  },
  exercisesList: {
    gap: 4,
    paddingTop: 2,
  },
  exerciseLine: {
    fontSize: 14,
    color: "#374151",
  },
  noExercisesText: {
    fontSize: 13,
    color: "#9ca3af",
    fontStyle: "italic",
  },
  deleteButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "#fee2e2",
  },
  deleteText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#b91c1c",
  },
  renameButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "#e5e7eb",
  },
  renameText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#111827",
  },
  emptyText: {
    textAlign: "center",
    color: "#6b7280",
    marginTop: 24,
    fontSize: 15,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 20,
    gap: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
  },
  statusRow: {
    flexDirection: "row",
    gap: 8,
  },
  statusChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "#e5e7eb",
  },
  statusChipActive: {
    backgroundColor: "#111827",
  },
  statusChipPlanned: {
    backgroundColor: "#2563eb",
  },
  statusChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
  },
  statusChipTextActive: {
    color: "#ffffff",
  },
  input: {
    backgroundColor: "#f9fafb",
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: "#111827",
  },
  notesInput: {
    minHeight: 72,
    textAlignVertical: "top",
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 4,
  },
  cancelButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: "#e5e7eb",
  },
  cancelText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111827",
  },
  saveButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: "#111827",
  },
  saveText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#ffffff",
  },
});
