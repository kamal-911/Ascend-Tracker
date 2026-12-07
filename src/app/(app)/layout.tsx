import { AppProvider } from "@/components/AppProvider";
import { Nav } from "@/components/Nav";
import { LooksProvider } from "@/components/Looks";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppProvider stage="app">
      <LooksProvider>
      <main className="mx-auto max-w-lg px-4 pb-32 pt-6" style={{ paddingTop: "max(1.5rem, env(safe-area-inset-top))" }}>
        {children}
      </main>
      <Nav />
      </LooksProvider>
    </AppProvider>
  );
}
