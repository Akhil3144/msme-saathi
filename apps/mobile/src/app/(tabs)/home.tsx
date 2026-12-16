import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { T as UI, lakh, tx } from "@saathi/shared";
import { Header } from "@/components/Header";
import { OfflineBanner, ProgressRing } from "@/components/misc";
import { openUpload } from "@/components/UploadSheet";
import { Card, Pill, Txt } from "@/components/ui";
import { C } from "@/lib/copy";
import { askInChat, planNow } from "@/lib/chat";
import { questionFor, type Journey } from "@/lib/questions";
import { get, useLang, useStore } from "@/lib/store";
import { R, useTheme } from "@/lib/theme";
import { tap } from "@/lib/haptics";
import { planProgress } from "@saathi/shared";
export { ErrorBoundary } from "../_layout";

function go(j: Journey) {
  const s = get();
  askInChat(questionFor(j, s.lang, s.profile));
  router.navigate("/chat");
}

function Tile({ icon, title, sub, onPress }: { icon: string; title: string; sub: string; onPress: () => void }) {
  const th = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={() => {
        tap();
        onPress();
      }}
      android_ripple={{ color: "rgba(47,91,234,0.12)" }}
      style={({ pressed }) => ({ width: "48%", backgroundColor: th.surface, borderWidth: 1, borderColor: th.line, borderRadius: R, padding: 12, gap: 4, opacity: pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] })}
    >
      <Txt size={22}>{icon}</Txt>
      <Txt w={700} size={14}>
        {title}
      </Txt>
      <Txt size={11.5} color={th.ink3}>
        {sub}
      </Txt>
    </Pressable>
  );
}

export default function Home() {
  const th = useTheme();
  const lang = useLang();
  const profile = useStore((s) => s.profile);
  useStore((s) => [s.flags, s.docs, s.caseStatus]);
  const aspiring = profile?.stage === "aspiring";
  const goal = Number(profile?.goal || 0);
  const name = profile?.name?.trim();
  const hello = name ? tx(UI.hello, lang).replace("{n}", name) : tx(UI.hello, lang).split(",")[0];
  const prog = planProgress(planNow());
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <Header />
      <OfflineBanner />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}>
        <Txt w={700} size={22}>
          {hello} 👋
        </Txt>
        <Txt size={12.5} color={th.ink3} w={600}>
          {tx(UI.first, lang).toUpperCase()}
        </Txt>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            tap();
            go(aspiring ? "setup" : "compliance");
          }}
          style={({ pressed }) => ({ backgroundColor: th.blue, borderRadius: R, padding: 16, gap: 4, opacity: pressed ? 0.85 : 1 })}
        >
          <Txt w={700} size={17} color={th.onNavy}>
            {tx(aspiring ? UI.p_setup : UI.a_comp, lang)} →
          </Txt>
          <Txt size={13} color={th.onNavy}>
            {tx(aspiring ? C.recoSetupSub : C.recoCompSub, lang)}
          </Txt>
        </Pressable>
        {goal > 0 ? (
          <Pressable onPress={() => { tap(); go("credit"); }} accessibilityRole="button">
            <Card style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Txt size={24}>₹</Txt>
              <View style={{ flex: 1 }}>
                <Txt w={700} size={15}>
                  {tx(C.credFor, lang).replace("{g}", lakh(goal, lang))}
                </Txt>
                <Txt size={12.5} color={th.ink3}>
                  {tx(UI.a_cred, lang)} · {tx(UI.agent, lang)}
                </Txt>
              </View>
              <Txt size={18} color={th.ink3}>›</Txt>
            </Card>
          </Pressable>
        ) : null}
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 }}>
          <Tile icon="📋" title={tx(UI.a_comp, lang)} sub={tx(UI.agent, lang)} onPress={() => go("compliance")} />
          <Tile icon="💰" title={tx(UI.a_cred, lang)} sub={tx(UI.agent, lang)} onPress={() => go("credit")} />
          <Tile icon="🛒" title={tx(UI.a_mkt, lang)} sub={tx(UI.agent, lang)} onPress={() => go("market")} />
          <Tile icon="🏗" title={tx(UI.p_setup, lang)} sub={tx(UI.pack, lang)} onPress={() => go("setup")} />
          <Tile icon="🤝" title={tx(UI.p_ref, lang)} sub={tx(UI.pack, lang)} onPress={() => go("counsellor")} />
          <Tile icon="📎" title={tx(C.uploadTile, lang)} sub="JPEG · PNG · PDF" onPress={openUpload} />
        </View>
        <Pressable onPress={() => router.navigate("/plan")} accessibilityRole="button">
          <Card style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <ProgressRing done={prog.done} total={prog.total} />
            <View style={{ flex: 1, gap: 4 }}>
              <Txt w={700} size={15}>
                {tx(UI.myplan, lang)}
              </Txt>
              {prog.next ? <Pill tone="info" text={`${tx(C.next, lang)}: ${tx(prog.next.title, lang)}`} /> : <Pill tone="ok" text={tx(C.allDone, lang)} />}
            </View>
          </Card>
        </Pressable>
        <Txt size={11.5} color={th.ink3} style={{ textAlign: "center" }}>
          {tx(C.noAi, lang)}
        </Txt>
      </ScrollView>
    </View>
  );
}
