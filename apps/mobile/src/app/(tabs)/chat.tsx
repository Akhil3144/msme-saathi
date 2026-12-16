import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { FlatList, KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { tx } from "@saathi/shared";
import { Header } from "@/components/Header";
import { OfflineBanner } from "@/components/misc";
import { MessageItem } from "@/components/chat/MessageItem";
import { Composer } from "@/components/chat/Composer";
import { Btn } from "@/components/ui";
import { C } from "@/lib/copy";
import { send, watchCase } from "@/lib/chat";
import { questionFor } from "@/lib/questions";
import { get, set, useLang, useStore, type Msg } from "@/lib/store";
import { useTheme } from "@/lib/theme";
export { ErrorBoundary } from "../_layout";

const HELLO_ID = "__hello__";

export default function Chat() {
  const th = useTheme();
  const lang = useLang();
  const messages = useStore((s) => s.messages);
  const caseId = useStore((s) => s.caseId);
  const caseStatus = useStore((s) => s.caseStatus);
  const pending = useStore((s) => s.pendingPrompt);
  const profile = useStore((s) => s.profile);
  const listRef = useRef<FlatList<Msg>>(null);

  // Inverted list: newest first, so the latest message is always at the bottom without manual scrolling.
  const data = useMemo(() => {
    const hello: Msg = { id: HELLO_ID, role: "bot", ts: 0, text: tx(C.chatHello, lang), spoken: tx(C.chatHello, lang) };
    return [...messages].reverse().concat(hello);
  }, [messages, lang]);

  useEffect(() => {
    watchCase();
  }, [caseId, caseStatus]);

  useFocusEffect(
    useCallback(() => {
      const p = get().pendingPrompt;
      if (p) {
        set({ pendingPrompt: null });
        send(p, "text");
      }
    }, [pending]),
  );

  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  }, [messages.length]);

  const renderItem = useCallback(({ item }: { item: Msg }) => <MessageItem msg={item} />, []);
  const live = caseStatus === "in_progress";
  const suggestions = profile?.stage === "aspiring" ? (["setup", "credit", "counsellor"] as const) : (["compliance", "credit", "market"] as const);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: th.bg }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Header sub={tx(live ? C.connectedCounsellor : C.agentsSub, lang)} />
      <OfflineBanner />
      <FlatList
        ref={listRef}
        inverted
        data={data}
        keyExtractor={(m) => m.id}
        renderItem={renderItem}
        contentContainerStyle={{ padding: 12, gap: 10 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        initialNumToRender={12}
        maxToRenderPerBatch={8}
        windowSize={9}
        removeClippedSubviews={Platform.OS === "android"}
      />
      {messages.length === 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 12, paddingBottom: 8 }}>
          {suggestions.map((j) => {
            const q = questionFor(j, lang, profile);
            return <Btn key={j} kind="chip" label={q.length > 42 ? q.slice(0, 40) + "…" : q} onPress={() => send(q, "text")} />;
          })}
        </ScrollView>
      ) : null}
      <View>
        <Composer />
      </View>
    </KeyboardAvoidingView>
  );
}
