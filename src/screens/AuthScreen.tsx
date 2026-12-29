import { useRef, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  KeyboardAvoidingView,
  LayoutAnimation,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  UIManager,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { loginUser, registerUser, type User } from "../db/database";

if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

type AuthMode = "login" | "register";

const TAB_PADDING = 4;
const TAB_GAP = 4;

interface AuthScreenProps {
  onAuthSuccess: (user: User) => void;
}

export default function AuthScreen({ onAuthSuccess }: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tabsWidth, setTabsWidth] = useState(0);

  const tabAnim = useRef(new Animated.Value(0)).current;
  const formOpacity = useRef(new Animated.Value(1)).current;
  const formTranslateY = useRef(new Animated.Value(0)).current;

  const isLogin = mode === "login";
  const tabItemWidth =
    tabsWidth > 0 ? (tabsWidth - TAB_PADDING * 2 - TAB_GAP) / 2 : 0;

  const indicatorTranslateX = tabAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, tabItemWidth + TAB_GAP],
  });

  const switchMode = (nextMode: AuthMode) => {
    if (nextMode === mode) return;

    setError(null);

    Animated.spring(tabAnim, {
      toValue: nextMode === "login" ? 0 : 1,
      damping: 20,
      stiffness: 240,
      mass: 0.8,
      useNativeDriver: true,
    }).start();

    Animated.parallel([
      Animated.timing(formOpacity, {
        toValue: 0,
        duration: 120,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(formTranslateY, {
        toValue: 6,
        duration: 120,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (!finished) return;

      LayoutAnimation.configureNext({
        duration: 220,
        create: {
          type: LayoutAnimation.Types.easeInEaseOut,
          property: LayoutAnimation.Properties.opacity,
        },
        update: {
          type: LayoutAnimation.Types.easeInEaseOut,
        },
        delete: {
          type: LayoutAnimation.Types.easeInEaseOut,
          property: LayoutAnimation.Properties.opacity,
        },
      });

      setMode(nextMode);
      formTranslateY.setValue(nextMode === "register" ? 8 : -8);

      Animated.parallel([
        Animated.timing(formOpacity, {
          toValue: 1,
          duration: 220,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(formTranslateY, {
          toValue: 0,
          duration: 220,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    });
  };

  const handleSubmit = async () => {
    if (loading) return;
    setError(null);

    const trimmedEmail = email.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!isLogin && name.trim().length < 2) {
      setError("Introduce tu nombre.");
      return;
    }

    if (!emailRegex.test(trimmedEmail)) {
      setError("Introduce un correo electrónico válido.");
      return;
    }

    if (password.length < 6) {
      setError("La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    if (!isLogin && password !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setLoading(true);
    try {
      const user = isLogin
        ? await loginUser(trimmedEmail, password)
        : await registerUser(name, trimmedEmail, password);
      onAuthSuccess(user);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo completar la operación.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.background}>
      <Image
        source={require("../../assets/authscreen/authscreen-background.webp")}
        style={[StyleSheet.absoluteFill, styles.backgroundImage]}
        resizeMode="cover"
      />
      <View style={[StyleSheet.absoluteFill, styles.overlay]} />
      <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Text style={styles.brand}>JACKED</Text>
            <Text style={styles.subtitle}>
              {isLogin
                ? "Inicia sesión para continuar con tus entrenamientos"
                : "Crea tu cuenta para empezar a entrenar"}
            </Text>
          </View>

          <View style={styles.card}>
            <View
              style={styles.tabs}
              onLayout={(e) => setTabsWidth(e.nativeEvent.layout.width)}
            >
              {tabItemWidth > 0 && (
                <Animated.View
                  style={[
                    styles.tabIndicator,
                    {
                      width: tabItemWidth,
                      transform: [{ translateX: indicatorTranslateX }],
                    },
                  ]}
                />
              )}
              <Pressable style={styles.tab} onPress={() => switchMode("login")}>
                <Text style={[styles.tabText, isLogin && styles.tabTextActive]}>
                  Iniciar sesión
                </Text>
              </Pressable>
              <Pressable
                style={styles.tab}
                onPress={() => switchMode("register")}
              >
                <Text
                  style={[styles.tabText, !isLogin && styles.tabTextActive]}
                >
                  Registrarse
                </Text>
              </Pressable>
            </View>

            <Animated.View
              style={[
                styles.formContent,
                {
                  opacity: formOpacity,
                  transform: [{ translateY: formTranslateY }],
                },
              ]}
            >
              {!isLogin && (
                <View style={styles.field}>
                  <Text style={styles.label}>Nombre</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Tu nombre"
                    placeholderTextColor="#9ca3af"
                    value={name}
                    onChangeText={setName}
                    autoCapitalize="words"
                    autoComplete="name"
                    textContentType="name"
                  />
                </View>
              )}

              <View style={styles.field}>
                <Text style={styles.label}>Correo electrónico</Text>
                <TextInput
                  style={styles.input}
                  placeholder="correo@ejemplo.com"
                  placeholderTextColor="#9ca3af"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  textContentType="emailAddress"
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Contraseña</Text>
                <View style={styles.passwordWrapper}>
                  <TextInput
                    style={styles.passwordInput}
                    placeholder="Mínimo 6 caracteres"
                    placeholderTextColor="#9ca3af"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete={isLogin ? "current-password" : "new-password"}
                    textContentType={isLogin ? "password" : "newPassword"}
                  />
                  <Pressable
                    style={styles.togglePassword}
                    onPress={() => setShowPassword((prev) => !prev)}
                    hitSlop={8}
                  >
                    <Text style={styles.togglePasswordText}>
                      {showPassword ? "Ocultar" : "Mostrar"}
                    </Text>
                  </Pressable>
                </View>
              </View>

              {!isLogin && (
                <View style={styles.field}>
                  <Text style={styles.label}>Confirmar contraseña</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Repite tu contraseña"
                    placeholderTextColor="#9ca3af"
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="new-password"
                    textContentType="newPassword"
                  />
                </View>
              )}

              {error && <Text style={styles.errorText}>{error}</Text>}

              <Pressable
                style={({ pressed }) => [
                  styles.button,
                  (pressed || loading) && styles.buttonPressed,
                ]}
                onPress={handleSubmit}
                disabled={loading}
              >
                <Text style={styles.buttonText}>
                  {loading
                    ? "Cargando..."
                    : isLogin
                      ? "Entrar"
                      : "Crear cuenta"}
                </Text>
              </Pressable>

              <Pressable
                style={styles.footerLink}
                onPress={() => switchMode(isLogin ? "register" : "login")}
              >
                <Text style={styles.footerText}>
                  {isLogin ? "¿No tienes cuenta? " : "¿Ya tienes cuenta? "}
                  <Text style={styles.footerTextBold}>
                    {isLogin ? "Regístrate" : "Inicia sesión"}
                  </Text>
                </Text>
              </Pressable>
            </Animated.View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
  },
  backgroundImage: {
    width: "100%",
    height: "100%",
  },
  overlay: {
    backgroundColor: "rgba(0, 0, 0, 0.45)",
  },
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "flex-start",
    paddingHorizontal: 20,
    paddingTop: 64,
    paddingBottom: 24,
    gap: 24,
  },
  header: {
    alignItems: "center",
    gap: 8,
  },
  brand: {
    fontSize: 32,
    fontWeight: "800",
    letterSpacing: 3,
    color: "#ffffff",
  },
  subtitle: {
    fontSize: 15,
    color: "#e5e7eb",
    textAlign: "center",
    maxWidth: 280,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 20,
    gap: 16,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  tabs: {
    position: "relative",
    flexDirection: "row",
    backgroundColor: "#f3f4f6",
    borderRadius: 10,
    padding: TAB_PADDING,
    gap: TAB_GAP,
  },
  tabIndicator: {
    position: "absolute",
    top: TAB_PADDING,
    bottom: TAB_PADDING,
    left: TAB_PADDING,
    backgroundColor: "#ffffff",
    borderRadius: 8,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: "center",
    zIndex: 1,
  },
  formContent: {
    gap: 16,
  },
  tabText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6b7280",
  },
  tabTextActive: {
    color: "#111827",
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
  },
  input: {
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: "#111827",
    backgroundColor: "#ffffff",
  },
  passwordWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 10,
    backgroundColor: "#ffffff",
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: "#111827",
  },
  togglePassword: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  togglePasswordText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#4b5563",
  },
  errorText: {
    fontSize: 13,
    color: "#dc2626",
    backgroundColor: "#fef2f2",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
  },
  infoText: {
    fontSize: 13,
    color: "#1f2937",
    backgroundColor: "#f3f4f6",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
  },
  button: {
    backgroundColor: "#111827",
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 4,
  },
  buttonPressed: {
    opacity: 0.85,
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
  },
  footerLink: {
    alignItems: "center",
    paddingVertical: 4,
  },
  footerText: {
    fontSize: 14,
    color: "#6b7280",
  },
  footerTextBold: {
    color: "#111827",
    fontWeight: "700",
  },
});
