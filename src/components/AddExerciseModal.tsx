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
}

const PAGE_SIZE = 20;
const BODYWEIGHT_KEY = "__bodyweight__";

const EQUIPMENT_LABELS_ES: Record<string, string> = {
  ab_crunch_machine: "Máquina de abdominales",
  ab_wheel: "Rueda abdominal",
  air_bike: "Bici de aire",
  assisted_pullup_machine: "Máquina de dominadas asistidas",
  back_extension_machine: "Máquina de extensión lumbar",
  barbell: "Barra",
  battle_rope: "Cuerda de batalla",
  bicep_curl_machine: "Máquina de curl de bíceps",
  bicycle: "Bicicleta",
  bosu_ball: "Bosu",
  cable: "Polea",
  chest_fly_machine: "Máquina de aperturas",
  chest_press_machine: "Máquina de press de pecho",
  climbing_rope: "Cuerda de trepa",
  dip_machine: "Máquina de fondos",
  dip_station: "Estación de fondos",
  donkey_calf_raise_machine: "Máquina de gemelos tipo burro",
  dumbbell: "Mancuernas",
  elliptical: "Elíptica",
  ez_bar: "Barra Z",
  flat_bench: "Banco plano",
  glute_ham_developer: "Banco GHD",
  hack_squat: "Sentadilla hack",
  hip_abduction_machine: "Máquina de abducción de cadera",
  hip_adduction_machine: "Máquina de aducción de cadera",
  hip_thrust_machine: "Máquina de hip thrust",
  jump_rope: "Comba",
  kettlebell: "Pesa rusa",
  lat_pulldown_machine: "Máquina de jalón al pecho",
  leg_curl: "Máquina de curl femoral",
  leg_extension: "Máquina de extensión de cuádriceps",
  leg_press: "Prensa de piernas",
  loop_band: "Banda elástica cerrada",
  medicine_ball: "Balón medicinal",
  pec_deck: "Pec deck",
  plate_loaded_dip_machine: "Máquina de fondos con discos",
  plate_loaded_lateral_raise_machine: "Máquina de elevaciones laterales",
  plates: "Discos",
  plyo_box: "Cajón pliométrico",
  preacher_curl_machine: "Máquina de curl predicador",
  pull_up_bar: "Barra de dominadas",
  resistance_band: "Banda de resistencia",
  reverse_fly_machine: "Máquina de pájaros",
  rings: "Anillas",
  rower: "Máquina de remo",
  sandbag: "Saco de arena",
  seated_calf_raise_machine: "Máquina de gemelos sentado",
  seated_row_machine: "Máquina de remo sentado",
  shoulder_press_machine: "Máquina de press de hombros",
  shrug_machine: "Máquina de encogimientos",
  ski_erg: "SkiErg",
  slam_ball: "Slam ball",
  sled: "Trineo",
  smith_machine: "Máquina Smith",
  stability_ball: "Fitball",
  stair_climber: "Escaladora",
  standing_calf_raise_machine: "Máquina de gemelos de pie",
  stationary_bike: "Bicicleta estática",
  suspension_trainer: "TRX / Entrenador en suspensión",
  trap_bar: "Barra hexagonal",
  treadmill: "Cinta de correr",
  tricep_extension_machine: "Máquina de extensión de tríceps",
  wall_ball: "Wall ball",
  wrist_roller: "Rodillo de muñeca",
};

function formatEquipmentLabel(equipment: string): string {
  return EQUIPMENT_LABELS_ES[equipment] ?? equipment.replace(/_/g, " ");
}

function getEquipmentList(item: ExerciseItem): string[] {
  if (!item.equipment) return [];
  return Array.isArray(item.equipment) ? item.equipment : [item.equipment];
}

export default function AddExerciseModal({
  visible,
  exercises,
  favoriteSet,
  onToggleFavorite,
  onClose,
}: AddExerciseModalProps) {
  const [query, setQuery] = useState("");
  const [selectedMuscle, setSelectedMuscle] = useState<string | null>(null);
  const [selectedEquipment, setSelectedEquipment] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const muscles = useMemo(() => {
    const set = new Set<string>();
    for (const ex of exercises) {
      if (ex.body_part) set.add(ex.body_part);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [exercises]);

  const equipments = useMemo(() => {
    const set = new Set<string>();
    for (const ex of exercises) {
      for (const eq of getEquipmentList(ex)) {
        set.add(eq);
      }
    }
    return Array.from(set).sort((a, b) =>
      formatEquipmentLabel(a).localeCompare(formatEquipmentLabel(b), "es"),
    );
  }, [exercises]);

  const filteredExercises = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (selectedMuscle && ex.body_part !== selectedMuscle) return false;
      if (selectedEquipment) {
        const eqList = getEquipmentList(ex);
        if (selectedEquipment === BODYWEIGHT_KEY) {
          if (!ex.is_bodyweight && eqList.length > 0) return false;
        } else if (!eqList.includes(selectedEquipment)) {
          return false;
        }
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
          <Text style={styles.title}>Añadir ejercicios</Text>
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
            <Pressable
              style={[
                styles.chip,
                selectedMuscle === null && styles.chipSelected,
              ]}
              onPress={() => setSelectedMuscle(null)}
            >
              <Text
                style={[
                  styles.chipText,
                  selectedMuscle === null && styles.chipTextSelected,
                ]}
              >
                Todos
              </Text>
            </Pressable>

            {muscles.map((muscle) => {
              const active = selectedMuscle === muscle;
              return (
                <Pressable
                  key={muscle}
                  style={[styles.chip, active && styles.chipSelected]}
                  onPress={() =>
                    setSelectedMuscle(active ? null : muscle)
                  }
                >
                  <Text
                    style={[
                      styles.chipText,
                      active && styles.chipTextSelected,
                    ]}
                  >
                    {muscle.replace(/_/g, " ")}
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
            <Pressable
              style={[
                styles.chip,
                selectedEquipment === null && styles.chipSelected,
              ]}
              onPress={() => setSelectedEquipment(null)}
            >
              <Text
                style={[
                  styles.chipText,
                  selectedEquipment === null && styles.chipTextSelected,
                ]}
              >
                Todo equipo
              </Text>
            </Pressable>

            <Pressable
              style={[
                styles.chip,
                selectedEquipment === BODYWEIGHT_KEY && styles.chipSelected,
              ]}
              onPress={() =>
                setSelectedEquipment(
                  selectedEquipment === BODYWEIGHT_KEY ? null : BODYWEIGHT_KEY,
                )
              }
            >
              <Text
                style={[
                  styles.chipText,
                  selectedEquipment === BODYWEIGHT_KEY && styles.chipTextSelected,
                ]}
              >
                Peso corporal
              </Text>
            </Pressable>

            {equipments.map((equipment) => {
              const active = selectedEquipment === equipment;
              return (
                <Pressable
                  key={equipment}
                  style={[styles.chip, active && styles.chipSelected]}
                  onPress={() =>
                    setSelectedEquipment(active ? null : equipment)
                  }
                >
                  <Text
                    style={[
                      styles.chipText,
                      active && styles.chipTextSelected,
                    ]}
                  >
                    {formatEquipmentLabel(equipment)}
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
