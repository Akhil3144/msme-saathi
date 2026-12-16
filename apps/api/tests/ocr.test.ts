import { describe, it, expect } from "vitest";
import { classifyText } from "../src/providers/ocr";

describe("OCR text classifier", () => {
  it("recognises a specimen Udyam certificate", () => {
    expect(classifyText("UDYAM REGISTRATION CERTIFICATE Ministry of Micro Small and Medium Enterprises Name: Meena Weaves SPECIMEN").type).toBe("udyam");
  });
  it("recognises a passbook", () => {
    expect(classifyText("STATE BANK SPECIMEN PASSBOOK Account statement IFSC SPEC0001 deposit withdrawal balance Name: Meena").type).toBe("bank");
  });
});
