import { useEffect, useMemo, useState } from "react";
import {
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
import { exerciseImages } from "../data/exerciseImages";

export interface ExerciseItem {
  id: string;
  name_en: string;
  name_es?: string;
  category?: string;
  difficulty?: string;
  body_part?: string;
  equipment?: string | string[];
  is_bodyweight?: boolean;
  images?: {
    flat?: {
      main?: string;
      start?: string;
      peak?: string;
    };
  };
}

export function getExerciseImage(item: ExerciseItem) {
  const relPath =
    item.images?.flat?.main ??
    item.images?.flat?.start ??
    item.images?.flat?.peak;
  if (!relPath) return undefined;
  const filename = relPath.split("/").pop();
  return filename ? exerciseImages[filename] : undefined;
}

interface AddExerciseModalProps {
  visible: boolean;
  exercises: ExerciseItem[];
  favoriteSet: Set<string>;
  onToggleFavorite: (exerciseId: string) => void;
  onClose: () => void;
  title?: string;
}

const PAGE_SIZE = 20;

type MuscleCategory =
  | "back"
  | "chest"
  | "core"
  | "full_body"
  | "arms"
  | "shoulders"
  | "legs";

const MUSCLE_CATEGORIES: { key: MuscleCategory; label: string }[] = [
  { key: "back", label: "Espalda" },
  { key: "chest", label: "Pecho" },
  { key: "core", label: "Core" },
  { key: "full_body", label: "Full body" },
  { key: "arms", label: "Brazo" },
  { key: "shoulders", label: "Hombro" },
  { key: "legs", label: "Pierna" },
];

function getMuscleCategory(item: ExerciseItem): MuscleCategory | null {
  switch (item.body_part) {
    case "back":
      return "back";
    case "chest":
      return "chest";
    case "core":
      return "core";
    case "full_body":
      return "full_body";
    case "upper_arms":
    case "lower_arms":
      return "arms";
    case "shoulders":
      return "shoulders";
    case "upper_legs":
    case "lower_legs":
      return "legs";
    default:
      return null;
  }
}

type EquipmentCategory =
  | "bodyweight"
  | "dumbbell"
  | "barbell"
  | "machines"
  | "cable"
  | "other";

const EQUIPMENT_CATEGORIES: { key: EquipmentCategory; label: string }[] = [
  { key: "bodyweight", label: "Peso corporal" },
  { key: "dumbbell", label: "Mancuernas" },
  { key: "barbell", label: "Barra" },
  { key: "machines", label: "Máquinas" },
  { key: "cable", label: "Poleas" },
  { key: "other", label: "Otros" },
];

const BARBELL_EQUIPMENTS = new Set(["barbell", "ez_bar", "trap_bar"]);

const MACHINE_EQUIPMENTS = new Set([
  "leg_press",
  "hack_squat",
  "leg_curl",
  "leg_extension",
  "pec_deck",
  "rower",
  "treadmill",
  "elliptical",
  "stair_climber",
  "stationary_bike",
  "air_bike",
  "ski_erg",
]);

function getEquipmentList(item: ExerciseItem): string[] {
  if (!item.equipment) return [];
  return Array.isArray(item.equipment) ? item.equipment : [item.equipment];
}

function getEquipmentCategory(item: ExerciseItem): EquipmentCategory {
  const eqList = getEquipmentList(item);
  if (eqList.length === 0) {
    return item.is_bodyweight ? "bodyweight" : "other";
  }
  if (eqList.includes("dumbbell")) return "dumbbell";
  if (eqList.some((eq) => BARBELL_EQUIPMENTS.has(eq))) return "barbell";
  if (eqList.includes("cable")) return "cable";
  if (
    eqList.some((eq) => eq.endsWith("_machine") || MACHINE_EQUIPMENTS.has(eq))
  ) {
    return "machines";
  }
  return "other";
}

export default function AddExerciseModal({
  visible,
  exercises,
  favoriteSet,
  onToggleFavorite,
  onClose,
  title = "Añadir ejercicios",
}: AddExerciseModalProps) {
  const [query, setQuery] = useState("");
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleCategory | null>(
    null,
  );
  const [selectedEquipment, setSelectedEquipment] =
    useState<EquipmentCategory | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const filteredExercises = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (selectedMuscle && getMuscleCategory(ex) !== selectedMuscle) {
        return false;
      }
      if (selectedEquipment && getEquipmentCategory(ex) !== selectedEquipment) {
        return false;
      }
      if (!q) return true;
      const nameEs = ex.name_es?.toLowerCase() ?? "";
      const nameEn = ex.name_en.toLowerCase();
      return nameEs.includes(q) || nameEn.includes(q);
    });
  }, [exercises, query, selectedMuscle, selectedEquipment]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [query, selectedMuscle, selectedEquipment]);

  const pagedExercises = useMemo(
    () => filteredExercises.slice(0, visibleCount),
    [filteredExercises, visibleCount],
  );

  const handleLoadMore = () => {
    if (visibleCount < filteredExercises.length) {
      setVisibleCount((prev) =>
        Math.min(prev + PAGE_SIZE, filteredExercises.length),
      );
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          <Pressable
            style={({ pressed }) => [
              styles.closeButton,
              pressed && styles.pressed,
            ]}
            onPress={onClose}
          >
            <Text style={styles.closeText}>Cerrar</Text>
          </Pressable>
        </View>

        <View style={styles.controls}>
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar ejercicio por nombre..."
            placeholderTextColor="#9ca3af"
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
            autoCorrect={false}
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {MUSCLE_CATEGORIES.map(({ key, label }) => {
              const active = selectedMuscle === key;
              return (
                <Pressable
                  key={label}
                  style={[styles.chip, active && styles.chipSelected]}
                  onPress={() => setSelectedMuscle(active ? null : key)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      active && styles.chipTextSelected,
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {EQUIPMENT_CATEGORIES.map(({ key, label }) => {
              const active = selectedEquipment === key;
              return (
                <Pressable
                  key={label}
                  style={[styles.chip, active && styles.chipSelected]}
                  onPress={() => setSelectedEquipment(active ? null : key)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      active && styles.chipTextSelected,
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <FlatList
          data={pagedExercises}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.4}
          initialNumToRender={PAGE_SIZE}
          maxToRenderPerBatch={PAGE_SIZE}
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              No se encontraron ejercicios.
            </Text>
          }
          renderItem={({ item }) => {
            const imageSource = getExerciseImage(item);
            const isAdded = favoriteSet.has(item.id);
            return (
              <View style={styles.card}>
                {imageSource ? (
                  <Image
                    source={imageSource}
                    style={styles.thumbnail}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={styles.thumbnailPlaceholder} />
                )}
                <View style={styles.cardBody}>
                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {item.name_es || item.name_en}
                  </Text>
                  <Text style={styles.cardMeta}>
                    {[item.body_part, item.difficulty, item.category]
                      .filter(Boolean)
                      .map((v) => v!.replace(/_/g, " "))
                      .join(" · ")}
                  </Text>
                </View>
                <Pressable
                  style={({ pressed }) => [
                    styles.toggleButton,
                    isAdded && styles.toggleButtonAdded,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => onToggleFavorite(item.id)}
                >
                  <Text
                    style={[
                      styles.toggleText,
                      isAdded && styles.toggleTextAdded,
                    ]}
                  >
                    {isAdded ? "✓" : "+"}
                  </Text>
                </Pressable>
              </View>
            );
          }}
        />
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
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#111827",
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
  pressed: {
    opacity: 0.75,
  },
  controls: {
    paddingTop: 6,
    paddingBottom: 8,
    gap: 10,
  },
  searchInput: {
    marginHorizontal: 20,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: "#111827",
  },
  chipsRow: {
    paddingHorizontal: 20,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "#e5e7eb",
  },
  chipSelected: {
    backgroundColor: "#111827",
  },
  chipText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
    textTransform: "capitalize",
  },
  chipTextSelected: {
    color: "#ffffff",
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 24,
    gap: 12,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 12,
    gap: 12,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  thumbnail: {
    width: 56,
    height: 56,
    borderRadius: 8,
    backgroundColor: "#f3f4f6",
  },
  thumbnailPlaceholder: {
    width: 56,
    height: 56,
    borderRadius: 8,
    backgroundColor: "#e5e7eb",
  },
  cardBody: {
    flex: 1,
    gap: 4,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
  },
  cardMeta: {
    fontSize: 12,
    color: "#6b7280",
    textTransform: "capitalize",
  },
  toggleButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#f3f4f6",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#d1d5db",
  },
  toggleButtonAdded: {
    backgroundColor: "#111827",
    borderColor: "#111827",
  },
  toggleText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    lineHeight: 20,
  },
  toggleTextAdded: {
    color: "#ffffff",
    fontSize: 15,
  },
  emptyText: {
    textAlign: "center",
    color: "#6b7280",
    marginTop: 32,
    fontSize: 15,
  },
});
