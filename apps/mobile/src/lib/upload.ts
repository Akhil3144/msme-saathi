/** Pick a document: camera, gallery or PDF. Images are resized to ≤1600 px and JPEG-compressed before upload. */
import { Alert } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { tx } from "@saathi/shared";
import { C } from "./copy";
import { get } from "./store";
import type { PickedFile } from "./chat";

const MAX = 1600;

async function compress(uri: string, w?: number, h?: number): Promise<{ uri: string }> {
  try {
    const ctx = ImageManipulator.ImageManipulator.manipulate(uri);
    if ((w || 0) > MAX || (h || 0) > MAX) {
      if ((w || 0) >= (h || 0)) ctx.resize({ width: MAX, height: null });
      else ctx.resize({ width: null, height: MAX });
    }
    const img = await ctx.renderAsync();
    const out = await img.saveAsync({ format: ImageManipulator.SaveFormat.JPEG, compress: 0.75 });
    return { uri: out.uri };
  } catch {
    return { uri };
  }
}

export async function pick(kind: "camera" | "gallery" | "pdf"): Promise<PickedFile | null> {
  const t = (o: { en: string; hi: string }) => tx(o, get().lang);
  if (kind === "pdf") {
    const r = await DocumentPicker.getDocumentAsync({ type: ["application/pdf", "image/*"], copyToCacheDirectory: true });
    if (r.canceled || !r.assets?.[0]) return null;
    const a = r.assets[0];
    const type = a.mimeType || (a.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/jpeg");
    if (type.startsWith("image/")) {
      const c = await compress(a.uri);
      return { uri: c.uri, name: "document.jpg", type: "image/jpeg", isImage: true, size: a.size };
    }
    return { uri: a.uri, name: a.name, type, isImage: false, size: a.size };
  }
  if (kind === "camera") {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) {
      Alert.alert("MSME Saathi", t(C.cameraDenied));
      return null;
    }
  }
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.9, exif: false };
  const r = kind === "camera" ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (r.canceled || !r.assets?.[0]) return null;
  const a = r.assets[0];
  const c = await compress(a.uri, a.width, a.height);
  return { uri: c.uri, name: "document.jpg", type: "image/jpeg", isImage: true, size: a.fileSize };
}
