/** Orb + "MSME Saathi" + agent subtitle + EN/हि toggle. Long-press the orb for presenter tools. */
import React from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tx } from "@saathi/shared";
import { Orb } from "./Orb";
import { Txt } from "./ui";
import { C } from "@/lib/copy";
import { set, useLang } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { tap, success } from "@/lib/haptics";

export function Header({ sub, settings = true }: { sub?: string; settings?: boolean }) {
  const th = useTheme();
  const lang = useLang();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top + 6, paddingBottom: 10, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 10, borderBottomWidth: 1, borderBottomColor: th.line, backgroundColor: th.surface }}>
      <Pressable
        testID="orb"
        accessibilityLabel="MSME Saathi"
        accessibilityHint="Long press for presenter tools"
        delayLongPress={600}
        onLongPress={() => {
          success();
          router.push({ pathname: "/settings", params: { demo: "1" } });
        }}
        hitSlop={8}
      >
        <Orb size={32} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Txt w={700} size={15.5}>
          MSME Saathi
        </Txt>
        <Txt size={12} color={th.ink3} numberOfLines={1}>
          {sub || tx(C.tagline, lang)}
        </Txt>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={lang === "hi" ? "Switch to English" : "हिन्दी में बदलें"}
        onPress={() => {
          tap();
          set({ lang: lang === "hi" ? "en" : "hi" });
        }}
        style={({ pressed }) => ({ borderWidth: 1, borderColor: th.line, backgroundColor: th.surface2, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, opacity: pressed ? 0.7 : 1 })}
      >
        <Txt w={700} size={13}>
          {lang === "hi" ? "EN" : "हि"}
        </Txt>
      </Pressable>
      {settings ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tx(C.settings, lang)}
          hitSlop={8}
          onPress={() => {
            tap();
            router.push("/settings");
          }}
          style={({ pressed }) => ({ paddingHorizontal: 4, opacity: pressed ? 0.6 : 1 })}
        >
          <Txt size={20} color={th.ink2}>
            ⚙︎
          </Txt>
        </Pressable>
      ) : null}
    </View>
  );
}
