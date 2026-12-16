/**
 * Generates six obviously-fake SPECIMEN sample images in data/samples/ for the upload demo.
 * Every name and number here is invented and marked SPECIMEN. Never put a real ID in this file.
 * Run: npm run samples   (needs Google Chrome installed; uses Playwright's chrome channel)
 */
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const OUT = path.join(process.cwd(), "data", "samples");

const base = (body: string, extra = "") => `<!doctype html><html><head><meta charset="utf-8"><style>
  body{margin:0;font-family:Verdana,"Noto Sans Devanagari",sans-serif;background:#fff;color:#111}
  .doc{width:900px;padding:36px 44px;box-sizing:border-box;position:relative;overflow:hidden}
  h1{font-size:30px;margin:0 0 6px} h2{font-size:22px;margin:0 0 18px;color:#333;font-weight:normal}
  .row{font-size:22px;margin:10px 0} .row b{display:inline-block;width:260px}
  table{border-collapse:collapse;width:100%;font-size:19px;margin-top:14px} td,th{border:1px solid #888;padding:7px 9px;text-align:left}
  .wm{position:absolute;top:42%;left:-40px;right:-40px;text-align:center;font-size:110px;font-weight:bold;color:rgba(220,0,0,.13);transform:rotate(-14deg);pointer-events:none}
  .note{margin-top:18px;font-size:16px;color:#b00}
  ${extra}
</style></head><body><div class="doc">${body}<div class="wm">SPECIMEN</div>
<div class="note">SPECIMEN for software demo only. Not a real document. Fictitious name and number.</div></div></body></html>`;

const SAMPLES: { file: string; html: string; blur?: boolean }[] = [
  {
    file: "01_aadhaar_style_specimen.png",
    html: base(`<h1>आधार · Aadhaar (SPECIMEN)</h1><h2>Unique Identification style demo card</h2>
      <div class="row"><b>Name / नाम:</b> Meena Devi Specimen</div>
      <div class="row"><b>Date of birth:</b> 01/01/1980</div>
      <div class="row"><b>Gender:</b> Female</div>
      <div class="row"><b>Number:</b> 9999 0000 5678</div>
      <div class="row">मेरा आधार, मेरी पहचान · demo text for the reading test</div>`),
  },
  {
    file: "02_pan_style_specimen.png",
    html: base(`<h1>INCOME TAX DEPARTMENT (SPECIMEN)</h1><h2>Permanent Account Number card style demo</h2>
      <div class="row"><b>Name:</b> Meena Devi Specimen</div>
      <div class="row"><b>Father's name:</b> Ram Lal Specimen</div>
      <div class="row"><b>Date of birth:</b> 01/01/1980</div>
      <div class="row"><b>Permanent Account Number:</b> ABCDE5678F</div>`),
  },
  {
    file: "03_udyam_certificate_specimen.png",
    html: base(`<h1>UDYAM REGISTRATION CERTIFICATE (SPECIMEN)</h1><h2>Ministry of MSME style demo certificate</h2>
      <div class="row"><b>Udyam number:</b> UDYAM-XX-00-0005678</div>
      <div class="row"><b>Name of enterprise:</b> Specimen Handloom Works</div>
      <div class="row"><b>Type of enterprise:</b> Micro</div>
      <div class="row"><b>Major activity:</b> Manufacturing (handloom textiles)</div>
      <div class="row"><b>Date of registration:</b> 15/06/2024</div>
      <div class="row"><b>District:</b> Varanasi, Uttar Pradesh</div>`),
  },
  {
    file: "04_bank_passbook_specimen.png",
    html: base(`<h1>SPECIMEN BANK · Statement of Account</h1><h2>Passbook style demo · Branch: Demo Nagar</h2>
      <div class="row"><b>Name:</b> Meena Devi Specimen</div>
      <div class="row"><b>Account number:</b> 000022225555678</div>
      <div class="row"><b>IFSC:</b> SPEC0000001</div>
      <div class="row"><b>Period:</b> Apr 2026 - Sep 2026</div>
      <table><tr><th>Date</th><th>Particulars</th><th>Withdrawal</th><th>Deposit</th><th>Balance</th></tr>
      <tr><td>02/04/2026</td><td>Opening balance</td><td></td><td></td><td>41,200</td></tr>
      <tr><td>11/04/2026</td><td>Sale of sarees</td><td></td><td>18,500</td><td>59,700</td></tr>
      <tr><td>20/04/2026</td><td>Yarn purchase</td><td>12,300</td><td></td><td>47,400</td></tr>
      <tr><td>05/05/2026</td><td>Sale of dupattas</td><td></td><td>9,800</td><td>57,200</td></tr></table>`),
  },
  {
    file: "05_itr_acknowledgement_specimen.png",
    html: base(`<h1>INDIAN INCOME TAX RETURN ACKNOWLEDGEMENT (SPECIMEN)</h1><h2>ITR-4 (Sugam) style demo acknowledgement</h2>
      <div class="row"><b>Name:</b> Meena Devi Specimen</div>
      <div class="row"><b>PAN:</b> ABCDE5678F</div>
      <div class="row"><b>Assessment year:</b> 2026-27</div>
      <div class="row"><b>Form number:</b> ITR-4</div>
      <div class="row"><b>Gross total income:</b> 3,10,000</div>
      <div class="row"><b>Acknowledgement number:</b> 000000000000001</div>`),
  },
  {
    file: "06_blurry_photo_specimen.png",
    blur: true,
    html: base(
      `<h1>SPECIMEN BANK · Statement of Account</h1><h2>Blurry photo demo</h2>
      <div class="row"><b>Name:</b> Meena Devi Specimen</div>
      <div class="row"><b>Account number:</b> 000022225555678</div>
      <div class="row"><b>Period:</b> Apr 2026 - Sep 2026</div>`,
      ".doc>*:not(.wm){filter:blur(7px)} .doc{transform:rotate(-4deg)}",
    ),
  },
];

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || "chrome" });
  const page = await browser.newPage({ viewport: { width: 900, height: 700 }, deviceScaleFactor: 2 });
  for (const s of SAMPLES) {
    await page.setContent(s.html, { waitUntil: "load" });
    const el = await page.$(".doc");
    await el!.screenshot({ path: path.join(OUT, s.file) });
    console.log("wrote", path.join("data/samples", s.file));
  }
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
