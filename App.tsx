import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { getCurrentUser, logoutUser, type User } from "./src/db/database";
import AuthScreen from "./src/screens/AuthScreen";
import ExercisesScreen from "./src/screens/ExercisesScreen";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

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
        <ExercisesScreen user={user} onLogout={handleLogout} />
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
});
