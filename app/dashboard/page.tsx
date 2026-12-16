import Dashboard from "@/components/dashboard/Dashboard";
import { Footer, StaffHeader } from "@/components/TopBar";

export default function Page() {
  return (
    <>
      <StaffHeader title="SIDBI programme dashboard" />
      <main style={{ maxWidth: 1320, margin: "0 auto", padding: "6px 24px" }}>
        <Dashboard />
      </main>
      <Footer />
    </>
  );
}
