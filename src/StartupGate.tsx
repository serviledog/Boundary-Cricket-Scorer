import { SurfaceView as View } from "./Surface";
import React, { useEffect, useState } from "react";
import { Image, StatusBar, Text, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
export function StartupGate({ children }: { children: React.ReactNode }) {
  const [show, setShow] = useState(true);
  const { width, height } = useWindowDimensions();
  useEffect(() => {
    // Brief brand moment only; the scorer may be reopening the app mid-over.
    const timer = setTimeout(() => setShow(false), 700);
    return () => clearTimeout(timer);
  }, []);
  if (!show) return <>{children}</>;
  const logoSize = Math.min(width * 0.76, height * 0.37, 360);
  const titleWidth = Math.min(width - 32, 480);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#101923" }}>
      <StatusBar barStyle="light-content" backgroundColor="#101923" />
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: 16,
        }}
      >
        <Image
          source={require("../assets/branding/app-title-v2.png")}
          accessibilityLabel="Boundary Cricket Scorer title"
          resizeMode="contain"
          style={{
            width: titleWidth,
            height: titleWidth / 3,
            position: "absolute",
            top: Math.max(
              16,
              Math.min(
                height * 0.06,
                height / 2 - logoSize / 2 - titleWidth / 3 - 16,
              ),
            ),
          }}
        />
        <Image
          source={require("../assets/branding/app-logo-v2.png")}
          accessibilityLabel="Boundary Cricket Scorer logo"
          resizeMode="contain"
          style={{ width: logoSize, height: logoSize }}
        />
      </View>
      <Text
        style={{
          color: "#BFCBD9",
          fontSize: 12,
          textAlign: "right",
          position: "absolute",
          right: 20,
          bottom: 16,
        }}
      >
        © J. Pickering
      </Text>
    </SafeAreaView>
  );
}
