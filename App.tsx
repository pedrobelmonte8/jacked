import { FlatList, Image, StyleSheet, Text, View } from "react-native";
import exercisesData from "./src/data/exercises.json";
import { exerciseImages } from "./src/data/exerciseImages";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

export default function App() {
  // Mostramos los primeros 20 para probar
  const list = exercisesData.exercises.slice(0, 20);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container}>
        <FlatList
          data={list}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const imgKey = `${item.id}-start.webp`;
            const imgSource =
              exerciseImages[imgKey] ?? exerciseImages[`${item.id}-main.webp`];

            return (
              <View style={styles.card}>
                {imgSource && (
                  <Image
                    source={imgSource}
                    style={styles.image}
                    resizeMode="contain"
                  />
                )}
                <View style={styles.info}>
                  <Text style={styles.title}>{item.name_es}</Text>
                  <Text style={styles.subtitle}>{item.primary_muscles}</Text>
                </View>
              </View>
            );
          }}
        />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    backgroundColor: "#fff",
    borderRadius: 12,
  },
  image: {
    width: 64,
    height: 64,
    borderRadius: 8,
  },
  info: {
    flex: 1,
  },
  title: {
    fontWeight: "600",
    fontSize: 16,
  },
  subtitle: {
    color: "#666",
    fontSize: 13,
  },
});
