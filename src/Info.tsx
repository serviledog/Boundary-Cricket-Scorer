import React, { useState } from "react";
import { Modal, ScrollView } from "react-native";
import { AppText as Text } from "./Typography";
import { SurfaceView as View, SurfacePressable as Pressable } from "./Surface";
import { useColors } from "./ColorTheme";
export function Info({
  children,
  title = "Information",
}: {
  children: React.ReactNode;
  title?: string;
}) {
  const [open, setOpen] = useState(false),
    c = useColors();
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title + " information"}
        onPress={() => setOpen(true)}
        style={{
          minWidth: 44,
          minHeight: 44,
          alignItems: "center",
          justifyContent: "center",
          alignSelf: "center",
        }}
      >
        <Text style={{ color: c.ink, fontSize: 22 }}>ⓘ</Text>
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          accessibilityLabel="Close information"
          accessibilityRole="button"
          onPress={() => setOpen(false)}
          style={{
            flex: 1,
            backgroundColor: "#00000099",
            justifyContent: "center",
            padding: 24,
          }}
        >
          <View
            style={{
              backgroundColor: c.card,
              maxHeight: "85%",
              borderRadius: 16,
              padding: 20,
              gap: 14,
            }}
          >
            <View
              style={{ flexDirection: "row", justifyContent: "space-between" }}
            >
              <Text style={{ color: c.ink, fontSize: 18, fontWeight: "800" }}>
                {title}
              </Text>
              <Text style={{ color: c.ink, fontSize: 22 }}>×</Text>
            </View>
            <ScrollView style={{ flexShrink: 1 }}>
              <Text style={{ color: c.ink, fontSize: 16, lineHeight: 24 }}>
                {children}
              </Text>
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}
