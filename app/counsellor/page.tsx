import CounsellorConsole from "@/components/dashboard/CounsellorConsole";
import { Footer, StaffHeader } from "@/components/TopBar";

export default function Page() {
  return (
    <>
      <StaffHeader title="Counsellor console" />
      <main style={{ maxWidth: 900, margin: "0 auto", padding: "6px 24px" }}>
        <CounsellorConsole />
      </main>
      <Footer />
    </>
  );
}
