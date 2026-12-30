import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import exercisesData from "../data/exercises.json";
import {
  addExerciseToWorkout,
  addWorkoutSet,
  DEFAULT_WORKOUT_NAME,
  getUserFavoriteExerciseIds,
  getWorkoutExercisesWithSets,
  removeExerciseFromWorkout,
  removeWorkoutSet,
  type Workout,
  type WorkoutExerciseWithSets,
} from "../db/database";
import AddExerciseModal, {
  type ExerciseItem,
  getExerciseImage,
} from "./AddExerciseModal";

const ALL_EXERCISES = (exercisesData as { exercises: ExerciseItem[] }).exercises;
const EXERCISE_MAP = new Map(ALL_EXERCISES.map((ex) => [ex.id, ex]));

interface WorkoutDetailModalProps {
  visible: boolean;
  userId: number;
  workout: Workout;
  onUpdateName: (workoutId: string, name: string) => Promise<void>;
  onClose: () => void;
}

type SetMode = "reps" | "time";

interface ExerciseDraft {
  mode: SetMode;
  reps: string;
  weight: string;
  seconds: string;
}

export default function WorkoutDetailModal({
  visible,
  userId,
  workout,
  onUpdateName,
  onClose,
}: WorkoutDetailModalProps) {
  const [items, setItems] = useState<WorkoutExerciseWithSets[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [showFavoritesPicker, setShowFavoritesPicker] = useState(false);
  const [showAllExercisesModal, setShowAllExercisesModal] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, ExerciseDraft>>({});
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState(
    workout.name || DEFAULT_WORKOUT_NAME,
  );

  useEffect(() => {
    setTitleInput(workout.name || DEFAULT_WORKOUT_NAME);
  }, [workout.name]);

  useEffect(() => {
    let active = true;
    Promise.all([
      getWorkoutExercisesWithSets(workout.id),
      getUserFavoriteExerciseIds(userId),
    ])
      .then(([workoutExercises, favIds]) => {
        if (!active) return;
        setItems(workoutExercises);
        setFavoriteIds(favIds);
      })
      .catch(() => {
        if (!active) return;
        setItems([]);
      });
    return () => {
      active = false;
    };
  }, [workout.id, userId]);

  const favoriteExercises = useMemo(() => {
    const favSet = new Set(favoriteIds);
    return ALL_EXERCISES.filter((ex) => favSet.has(ex.id));
  }, [favoriteIds]);

  const sessionExerciseSet = useMemo(
    () => new Set(items.map((item) => item.exercise_id)),
    [items],
  );

  const getDraft = (workoutExerciseId: string, exercise?: ExerciseItem): ExerciseDraft => {
    if (drafts[workoutExerciseId]) return drafts[workoutExerciseId];
    const isTimeDefault =
      exercise?.category === "cardio" || exercise?.category === "stretching";
    return {
      mode: isTimeDefault ? "time" : "reps",
      reps: "",
      weight: "",
      seconds: "",
    };
  };

  const updateDraft = (
    workoutExerciseId: string,
    patch: Partial<ExerciseDraft>,
    exercise?: ExerciseItem,
  ) => {
    setDrafts((prev) => ({
      ...prev,
      [workoutExerciseId]: {
        ...getDraft(workoutExerciseId, exercise),
        ...patch,
      },
    }));
  };

  const handleSaveTitle = async () => {
    await onUpdateName(workout.id, titleInput);
    setEditingTitle(false);
  };

  const handleAddExercise = async (exerciseId: string) => {
    try {
      const created = await addExerciseToWorkout(workout.id, exerciseId);
      setItems((prev) => [...prev, created]);
      setShowFavoritesPicker(false);
    } catch {
      Alert.alert("Error", "No se pudo añadir el ejercicio.");
    }
  };

  const handleRemoveExercise = async (workoutExerciseId: string) => {
    setItems((prev) => prev.filter((item) => item.id !== workoutExerciseId));
    await removeExerciseFromWorkout(workoutExerciseId).catch(() => {
      getWorkoutExercisesWithSets(workout.id).then(setItems).catch(() => {});
    });
  };

  const handleToggleExerciseFromCatalog = async (exerciseId: string) => {
    const existing = items.find((item) => item.exercise_id === exerciseId);
    if (existing) {
      await handleRemoveExercise(existing.id);
    } else {
      await handleAddExercise(exerciseId);
    }
  };

  const handleAddSet = async (
    workoutExerciseId: string,
    exercise?: ExerciseItem,
  ) => {
    const draft = getDraft(workoutExerciseId, exercise);
    if (draft.mode === "reps") {
      const repsNum = parseInt(draft.reps, 10);
      if (!repsNum || repsNum <= 0) {
        Alert.alert("Repeticiones", "Introduce un número de repeticiones.");
        return;
      }
      const weightNum = draft.weight.trim()
        ? parseFloat(draft.weight.replace(",", "."))
        : null;
      const created = await addWorkoutSet(workoutExerciseId, {
        reps: repsNum,
        weight: weightNum && !Number.isNaN(weightNum) ? weightNum : null,
      });
      setItems((prev) =>
        prev.map((item) =>
          item.id === workoutExerciseId
            ? { ...item, sets: [...item.sets, created] }
            : item,
        ),
      );
      updateDraft(workoutExerciseId, { reps: "", weight: "" }, exercise);
    } else {
      const secondsNum = parseInt(draft.seconds, 10);
      if (!secondsNum || secondsNum <= 0) {
        Alert.alert("Tiempo", "Introduce la duración en segundos.");
        return;
      }
      const created = await addWorkoutSet(workoutExerciseId, {
        durationSeconds: secondsNum,
      });
      setItems((prev) =>
        prev.map((item) =>
          item.id === workoutExerciseId
            ? { ...item, sets: [...item.sets, created] }
            : item,
        ),
      );
      updateDraft(workoutExerciseId, { seconds: "" }, exercise);
    }
  };

  const handleRemoveSet = async (workoutExerciseId: string, setId: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === workoutExerciseId
          ? { ...item, sets: item.sets.filter((s) => s.id !== setId) }
          : item,
      ),
    );
    await removeWorkoutSet(setId).catch(() => {
      getWorkoutExercisesWithSets(workout.id).then(setItems).catch(() => {});
    });
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            {editingTitle ? (
              <View style={styles.titleEditRow}>
                <TextInput
                  style={styles.titleInput}
                  value={titleInput}
                  onChangeText={setTitleInput}
                  placeholder={DEFAULT_WORKOUT_NAME}
                  autoFocus
                />
                <Pressable style={styles.saveTitleBtn} onPress={handleSaveTitle}>
                  <Text style={styles.saveTitleText}>OK</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable onPress={() => setEditingTitle(true)}>
                <Text style={styles.title}>
                  {workout.name || DEFAULT_WORKOUT_NAME}
                </Text>
                <Text style={styles.subtitle}>
                  {workout.date} · Pulsa el título para editar
                </Text>
              </Pressable>
            )}
          </View>

          <Pressable style={styles.closeButton} onPress={onClose}>
            <Text style={styles.closeText}>Cerrar</Text>
          </Pressable>
        </View>

        <View style={styles.toolbar}>
          <Pressable
            style={[styles.addExerciseBtn, styles.toolbarBtn]}
            onPress={() => setShowFavoritesPicker((prev) => !prev)}
          >
            <Text style={styles.addExerciseText}>
              {showFavoritesPicker ? "Ocultar favoritos" : "+ Favoritos"}
            </Text>
          </Pressable>
          <Pressable
            style={[styles.otherExerciseBtn, styles.toolbarBtn]}
            onPress={() => {
              setShowFavoritesPicker(false);
              setShowAllExercisesModal(true);
            }}
          >
            <Text style={styles.otherExerciseText}>+ Otros ejercicios</Text>
          </Pressable>
        </View>

        {showFavoritesPicker && (
          <View style={styles.pickerBox}>
            <Text style={styles.pickerTitle}>Tus ejercicios favoritos</Text>
            {favoriteExercises.length === 0 ? (
              <Text style={styles.emptyPickerText}>
                Aún no tienes ejercicios favoritos. Añádelos en la pestaña
                Ejercicios.
              </Text>
            ) : (
              <ScrollView style={styles.pickerList}>
                {favoriteExercises.map((ex) => {
                  const img = getExerciseImage(ex);
                  return (
                    <Pressable
                      key={ex.id}
                      style={styles.pickerRow}
                      onPress={() => handleAddExercise(ex.id)}
                    >
                      {img ? (
                        <Image
                          source={img}
                          style={styles.pickerThumb}
                          resizeMode="cover"
                        />
                      ) : (
                        <View style={styles.pickerThumbPlaceholder} />
                      )}
                      <Text style={styles.pickerName} numberOfLines={1}>
                        {ex.name_es || ex.name_en}
                      </Text>
                      <Text style={styles.pickerPlus}>+</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>
        )}

        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              No has añadido ejercicios a esta sesión.
            </Text>
          }
          renderItem={({ item }) => {
            const exercise = EXERCISE_MAP.get(item.exercise_id);
            const draft = getDraft(item.id, exercise);
            return (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>
                    {exercise?.name_es || exercise?.name_en || item.exercise_id}
                  </Text>
                  <Pressable onPress={() => handleRemoveExercise(item.id)}>
                    <Text style={styles.removeText}>Quitar</Text>
                  </Pressable>
                </View>

                {item.sets.length > 0 && (
                  <View style={styles.setsList}>
                    {item.sets.map((s, idx) => (
                      <View key={s.id} style={styles.setRow}>
                        <Text style={styles.setText}>
                          Serie {idx + 1}:{" "}
                          {s.duration_seconds != null
                            ? `${s.duration_seconds} s`
                            : `${s.reps ?? 0} reps${
                                s.weight != null ? ` · ${s.weight} kg` : ""
                              }`}
                        </Text>
                        <Pressable
                          onPress={() => handleRemoveSet(item.id, s.id)}
                        >
                          <Text style={styles.removeSetText}>×</Text>
                        </Pressable>
                      </View>
                    ))}
                  </View>
                )}

                <View style={styles.modeRow}>
                  <Pressable
                    style={[
                      styles.modeChip,
                      draft.mode === "reps" && styles.modeChipActive,
                    ]}
                    onPress={() =>
                      updateDraft(item.id, { mode: "reps" }, exercise)
                    }
                  >
                    <Text
                      style={[
                        styles.modeText,
                        draft.mode === "reps" && styles.modeTextActive,
                      ]}
                    >
                      Repeticiones
                    </Text>
                  </Pressable>
                  <Pressable
                    style={[
                      styles.modeChip,
                      draft.mode === "time" && styles.modeChipActive,
                    ]}
                    onPress={() =>
                      updateDraft(item.id, { mode: "time" }, exercise)
                    }
                  >
                    <Text
                      style={[
                        styles.modeText,
                        draft.mode === "time" && styles.modeTextActive,
                      ]}
                    >
                      Tiempo (seg)
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.addSetRow}>
                  {draft.mode === "reps" ? (
                    <>
                      <TextInput
                        style={styles.smallInput}
                        placeholder="Reps"
                        placeholderTextColor="#9ca3af"
                        keyboardType="number-pad"
                        value={draft.reps}
                        onChangeText={(val) =>
                          updateDraft(item.id, { reps: val }, exercise)
                        }
                      />
                      <TextInput
                        style={styles.smallInput}
                        placeholder="Kg (opc)"
                        placeholderTextColor="#9ca3af"
                        keyboardType="decimal-pad"
                        value={draft.weight}
                        onChangeText={(val) =>
                          updateDraft(item.id, { weight: val }, exercise)
                        }
                      />
                    </>
                  ) : (
                    <TextInput
                      style={styles.smallInput}
                      placeholder="Segundos"
                      placeholderTextColor="#9ca3af"
                      keyboardType="number-pad"
                      value={draft.seconds}
                      onChangeText={(val) =>
                        updateDraft(item.id, { seconds: val }, exercise)
                      }
                    />
                  )}
                  <Pressable
                    style={styles.addSetBtn}
                    onPress={() => handleAddSet(item.id, exercise)}
                  >
                    <Text style={styles.addSetText}>+ Serie</Text>
                  </Pressable>
                </View>
              </View>
            );
          }}
        />

        {showAllExercisesModal && (
          <AddExerciseModal
            visible={showAllExercisesModal}
            exercises={ALL_EXERCISES}
            favoriteSet={sessionExerciseSet}
            onToggleFavorite={handleToggleExerciseFromCatalog}
            onClose={() => setShowAllExercisesModal(false)}
            title="Añadir otro ejercicio"
          />
        )}
      </SafeAreaView>
    </Modal>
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
    gap: 12,
  },
  headerLeft: {
    flex: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#111827",
  },
  subtitle: {
    fontSize: 13,
    color: "#6b7280",
    marginTop: 2,
  },
  titleEditRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  titleInput: {
    flex: 1,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 16,
    color: "#111827",
  },
  saveTitleBtn: {
    backgroundColor: "#111827",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  saveTitleText: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 13,
  },
  closeButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: "#e5e7eb",
  },
  closeText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#111827",
  },
  toolbar: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingVertical: 8,
    gap: 10,
  },
  toolbarBtn: {
    flex: 1,
  },
  addExerciseBtn: {
    backgroundColor: "#111827",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  addExerciseText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
  otherExerciseBtn: {
    backgroundColor: "#e5e7eb",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  otherExerciseText: {
    color: "#111827",
    fontSize: 14,
    fontWeight: "700",
  },
  pickerBox: {
    marginHorizontal: 20,
    marginBottom: 10,
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 12,
    maxHeight: 220,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  pickerTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 8,
  },
  emptyPickerText: {
    fontSize: 13,
    color: "#6b7280",
  },
  pickerList: {
    flexGrow: 0,
  },
  pickerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  pickerThumb: {
    width: 36,
    height: 36,
    borderRadius: 6,
    backgroundColor: "#f3f4f6",
  },
  pickerThumbPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: 6,
    backgroundColor: "#e5e7eb",
  },
  pickerName: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: "#111827",
  },
  pickerPlus: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    paddingHorizontal: 6,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 24,
    gap: 12,
  },
  emptyText: {
    textAlign: "center",
    color: "#6b7280",
    marginTop: 28,
    fontSize: 15,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 14,
    gap: 10,
    elevation: 1,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  cardTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },
  removeText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#b91c1c",
  },
  setsList: {
    gap: 6,
  },
  setRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#f9fafb",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  setText: {
    fontSize: 14,
    color: "#111827",
    fontWeight: "500",
  },
  removeSetText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#6b7280",
    paddingHorizontal: 6,
  },
  modeRow: {
    flexDirection: "row",
    gap: 8,
  },
  modeChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "#e5e7eb",
  },
  modeChipActive: {
    backgroundColor: "#111827",
  },
  modeText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#374151",
  },
  modeTextActive: {
    color: "#ffffff",
  },
  addSetRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  smallInput: {
    flex: 1,
    backgroundColor: "#f9fafb",
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    color: "#111827",
  },
  addSetBtn: {
    backgroundColor: "#111827",
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  addSetText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
  },
});
