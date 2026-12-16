/** 📎 upload · input · 🎙 mic · send. Mic shows listening (timer, max 30 s), transcribing and sending, with cancel. */
import React, { useCallback, useState } from "react";
import { Keyboard, Pressable, TextInput, View } from "react-native";
import { T as UI, tx } from "@saathi/shared";
import { Btn, Txt } from "../ui";
import { toast } from "../misc";
import { openUpload } from "../UploadSheet";
import { C } from "@/lib/copy";
import { send } from "@/lib/chat";
import { MAX_SECONDS, useVoice } from "@/lib/voice";
import { useLang, useStore } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { tap } from "@/lib/haptics";

function Round({ label, onPress, children, bg, disabled, testID }: { label: string; onPress: () => void; children: React.ReactNode; bg?: string; disabled?: boolean; testID?: string }) {
  const th = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      hitSlop={6}
      onPress={() => {
        tap();
        onPress();
      }}
      android_ripple={{ color: "rgba(47,91,234,0.2)", borderless: true }}
      style={({ pressed }) => ({
        width: 42,
        height: 42,
        borderRadius: 21,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: bg || th.surface2,
        borderWidth: bg ? 0 : 1,
        borderColor: th.line,
        opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        transform: [{ scale: pressed ? 0.94 : 1 }],
      })}
    >
      {children}
    </Pressable>
  );
}

export function Composer() {
  const th = useTheme();
  const lang = useLang();
  const busy = useStore((s) => s.busy);
  const live = useStore((s) => s.caseStatus === "in_progress");
  const [text, setText] = useState("");
  const notice = useCallback((m: string) => toast(m), []);
  const voice = useVoice(notice);

  const submit = () => {
    // Close the keyboard so the answer (and the tab bar) are fully visible.
    Keyboard.dismiss();
    const q = text.trim();
    if (!q) return;
    setText("");
    send(q, "text");
  };

  if (voice.state !== "idle") {
    const label = voice.state === "listening" ? C.listening : voice.state === "transcribing" ? C.transcribing : C.sending;
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderTopWidth: 1, borderTopColor: th.line, backgroundColor: th.surface }}>
        <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: voice.state === "listening" ? th.red : th.blue }} />
        <View style={{ flex: 1 }}>
          <Txt w={600} size={13.5}>
            {tx(label, lang)}
          </Txt>
          {voice.state === "listening" ? (
            <Txt size={12} color={th.ink3}>
              0:{String(voice.seconds).padStart(2, "0")} / 0:{MAX_SECONDS}
            </Txt>
          ) : null}
        </View>
        <Btn kind="ghost" small label={tx(C.cancel, lang)} onPress={voice.cancel} />
        {voice.state === "listening" ? (
          <Round label={tx(C.stop, lang)} onPress={voice.stop} bg={th.navy}>
            <Txt w={700} size={16} color={th.onNavy}>
              ■
            </Txt>
          </Round>
        ) : null}
      </View>
    );
  }

  return (
    <View style={{ borderTopWidth: 1, borderTopColor: th.line, backgroundColor: th.surface }}>
      {live ? (
        <Txt size={11.5} w={600} color={th.green} style={{ paddingHorizontal: 14, paddingTop: 6 }}>
          ● {tx(C.connectedCounsellor, lang)}
        </Txt>
      ) : null}
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, padding: 10 }}>
        <Round testID="composer-upload" label={tx(C.uploadTitle, lang)} onPress={openUpload}>
          <Txt size={18}>📎</Txt>
        </Round>
        <TextInput
          testID="composer-input"
          value={text}
          onChangeText={setText}
          placeholder={live ? tx(C.msgCounsellor, lang) : tx(UI.ph, lang)}
          placeholderTextColor={th.ink3}
          multiline
          maxLength={600}
          onSubmitEditing={submit}
          submitBehavior="submit"
          returnKeyType="send"
          accessibilityLabel={tx(UI.ph, lang)}
          maxFontSizeMultiplier={1.5}
          style={{ flex: 1, minHeight: 42, maxHeight: 120, borderWidth: 1, borderColor: th.line, borderRadius: 21, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 10, fontSize: 15, color: th.ink, backgroundColor: th.surface2, fontFamily: lang === "hi" ? "NotoSansDevanagari_400Regular" : "Inter_400Regular" }}
        />
        {text.trim() ? (
          <Round testID="composer-send" label="Send" onPress={submit} bg={th.blue} disabled={busy && !live}>
            <Txt w={700} size={17} color={th.onNavy}>
              ➤
            </Txt>
          </Round>
        ) : (
          <Round label={tx(C.byVoice, lang)} onPress={voice.start} bg={th.navy} disabled={busy}>
            <Txt size={18} color={th.onNavy}>
              🎙
            </Txt>
          </Round>
        )}
      </View>
    </View>
  );
}
