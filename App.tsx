import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { getCurrentUser, logoutUser, type User } from "./src/db/database";
import AuthScreen from "./src/screens/AuthScreen";
import ExercisesScreen from "./src/screens/ExercisesScreen";
import WorkoutsScreen from "./src/screens/WorkoutsScreen";

type AppTab = "workouts" | "exercises";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [activeTab, setActiveTab] = useState<AppTab>("workouts");

  useEffect(() => {
    getCurrentUser()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setCheckingSession(false));
  }, []);

  const handleLogout = async () => {
    await logoutUser();
    setUser(null);
  };

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {checkingSession ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color="#111827" />
        </View>
      ) : user ? (
        <View style={styles.appContainer}>
          <View style={styles.screenContainer}>
            {activeTab === "workouts" ? (
              <WorkoutsScreen user={user} onLogout={handleLogout} />
            ) : (
              <ExercisesScreen user={user} onLogout={handleLogout} />
            )}
          </View>
          <SafeAreaView edges={["bottom"]} style={styles.tabBarSafe}>
            <View style={styles.tabBar}>
              <Pressable
                style={[
                  styles.tabButton,
                  activeTab === "workouts" && styles.tabButtonActive,
                ]}
                onPress={() => setActiveTab("workouts")}
              >
                <Text
                  style={[
                    styles.tabText,
                    activeTab === "workouts" && styles.tabTextActive,
                  ]}
                >
                  Sesiones
                </Text>
              </Pressable>
              <Pressable
                style={[
                  styles.tabButton,
                  activeTab === "exercises" && styles.tabButtonActive,
                ]}
                onPress={() => setActiveTab("exercises")}
              >
                <Text
                  style={[
                    styles.tabText,
                    activeTab === "exercises" && styles.tabTextActive,
                  ]}
                >
                  Ejercicios
                </Text>
              </Pressable>
            </View>
          </SafeAreaView>
        </View>
      ) : (
        <AuthScreen onAuthSuccess={setUser} />
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f5f5f5",
  },
  appContainer: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  screenContainer: {
    flex: 1,
  },
  tabBarSafe: {
    backgroundColor: "#ffffff",
    borderTopWidth: 1,
    borderTopColor: "#e5e7eb",
  },
  tabBar: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 10,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
    backgroundColor: "#f3f4f6",
  },
  tabButtonActive: {
    backgroundColor: "#111827",
  },
  tabText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#374151",
  },
  tabTextActive: {
    color: "#ffffff",
  },
});
