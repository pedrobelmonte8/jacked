import { useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { exerciseImages } from "../data/exerciseImages";
import exercisesData from "../data/exercises.json";
import { getUserFavoriteExerciseIds, type User } from "../db/database";

interface ExerciseItem {
  id: string;
  name_en: string;
  name_es?: string;
  category?: string;
  difficulty?: string;
  body_part?: string;
  images?: {
    flat?: {
      main?: string;
      start?: string;
      peak?: string;
    };
  };
}

interface ExercisesScreenProps {
  user: User;
  onLogout: () => void;
}

const ALL_EXERCISES = (exercisesData as { exercises: ExerciseItem[] }).exercises;

function getExerciseImage(item: ExerciseItem) {
  const relPath =
    item.images?.flat?.main ??
    item.images?.flat?.start ??
    item.images?.flat?.peak;
  if (!relPath) return undefined;
  const filename = relPath.split("/").pop();
  return filename ? exerciseImages[filename] : undefined;
}

export default function ExercisesScreen({ user, onLogout }: ExercisesScreenProps) {
  const [query, setQuery] = useState("");
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    getUserFavoriteExerciseIds(user.id)
      .then((ids) => {
        if (active) setFavoriteIds(ids);
      })
      .catch(() => {
        if (active) setFavoriteIds([]);
      });
    return () => {
      active = false;
    };
  }, [user.id]);

  const favoriteExercises = useMemo(() => {
    const favoriteSet = new Set(favoriteIds);
    return ALL_EXERCISES.filter((ex) => favoriteSet.has(ex.id));
  }, [favoriteIds]);

  const filteredExercises = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return favoriteExercises;
    return favoriteExercises.filter((ex) => {
      const nameEs = ex.name_es?.toLowerCase() ?? "";
      const nameEn = ex.name_en.toLowerCase();
      const bodyPart = ex.body_part?.toLowerCase() ?? "";
      return nameEs.includes(q) || nameEn.includes(q) || bodyPart.includes(q);
    });
  }, [favoriteExercises, query]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Ejercicios</Text>
          <Text style={styles.subtitle}>Hola, {user.name}</Text>
        </View>
        <Pressable
          style={({ pressed }) => [
            styles.logoutButton,
            pressed && styles.logoutPressed,
          ]}
          onPress={onLogout}
        >
          <Text style={styles.logoutText}>Cerrar sesión</Text>
        </Pressable>
      </View>

      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar en tus ejercicios..."
          placeholderTextColor="#9ca3af"
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Pressable
          style={({ pressed }) => [
            styles.addButton,
            pressed && styles.logoutPressed,
          ]}
          onPress={() => setIsAddModalOpen(true)}
        >
          <Text style={styles.addButtonText}>+ Añadir ejercicios</Text>
        </Pressable>
      </View>

      <FlatList
        data={filteredExercises}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={7}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            {favoriteExercises.length === 0
              ? "Aún no tienes ejercicios favoritos."
              : "No se encontraron ejercicios."}
          </Text>
        }
        renderItem={({ item }) => {
          const imageSource = getExerciseImage(item);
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
            </View>
          );
        }}
      />

      {isAddModalOpen && (
        <Modal
          visible={isAddModalOpen}
          animationType="slide"
          transparent
          onRequestClose={() => setIsAddModalOpen(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Añadir ejercicios</Text>
              <Pressable
                style={({ pressed }) => [
                  styles.logoutButton,
                  pressed && styles.logoutPressed,
                ]}
                onPress={() => setIsAddModalOpen(false)}
              >
                <Text style={styles.logoutText}>Cerrar</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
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
  logoutPressed: {
    opacity: 0.75,
  },
  logoutText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#111827",
  },
  searchContainer: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    gap: 10,
  },
  addButton: {
    backgroundColor: "#111827",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  addButtonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
  searchInput: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: "#111827",
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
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
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: "#f3f4f6",
  },
  thumbnailPlaceholder: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: "#e5e7eb",
  },
  cardBody: {
    flex: 1,
    gap: 4,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
  },
  cardMeta: {
    fontSize: 13,
    color: "#6b7280",
    textTransform: "capitalize",
  },
  emptyText: {
    textAlign: "center",
    color: "#6b7280",
    marginTop: 32,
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
    gap: 16,
    alignItems: "flex-start",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
  },
});
