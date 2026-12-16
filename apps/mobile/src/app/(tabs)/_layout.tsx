import React from "react";
import { Tabs } from "expo-router/js-tabs";
import { T as UI, tx } from "@saathi/shared";
import { Txt } from "@/components/ui";
import { useLang } from "@/lib/store";
import { useTheme } from "@/lib/theme";
export { ErrorBoundary } from "../_layout";

const icon = (g: string) => ({ color }: { color: unknown }) => (
  <Txt size={20} color={String(color)} style={{ lineHeight: 24 }}>
    {g}
  </Txt>
);

export default function TabsLayout() {
  const th = useTheme();
  const lang = useLang();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: th.blue,
        tabBarInactiveTintColor: th.ink3,
        tabBarStyle: { backgroundColor: th.surface, borderTopColor: th.line },
        tabBarLabelStyle: { fontFamily: lang === "hi" ? "NotoSansDevanagari_600SemiBold" : "Inter_600SemiBold", fontSize: 12 },
        sceneStyle: { backgroundColor: th.bg },
      }}
    >
      <Tabs.Screen name="home" options={{ title: tx(UI.home, lang), tabBarIcon: icon("⌂") }} />
      <Tabs.Screen name="chat" options={{ title: tx(UI.chat, lang), tabBarIcon: icon("✉︎") }} />
      <Tabs.Screen name="plan" options={{ title: tx(UI.plan, lang), tabBarIcon: icon("☑︎") }} />
    </Tabs>
  );
}
