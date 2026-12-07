"use client";

import { createContext, Suspense, useContext, useEffect, useMemo, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { Toaster } from "sonner";
import { STAFF_PERSONAS, can, type Capability, type StaffPersona } from "@/lib/rbac/roles";
import type { OpsRequestContext } from "@/lib/api/ops-api";
import type { StaffRole } from "@/lib/contracts/enums";

export type DensityMode = "compact" | "default" | "comfortable";
export type EnvRegion = "all" | "us" | "eu" | "ap";

interface OpsContextValue {
  persona: StaffPersona;
  setPersonaByRole: (role: StaffRole) => void;
  setPersona: (p: StaffPersona) => void;
  signedIn: boolean;
  setSignedIn: (v: boolean) => void;
  ticket: string;
  setTicket: (t: string) => void;
  region: EnvRegion;
  setRegion: (r: EnvRegion) => void;
  density: DensityMode;
  setDensity: (d: DensityMode) => void;
  utcTime: boolean;
  setUtcTime: (v: boolean) => void;
  pollingPaused: boolean;
  setPollingPaused: (v: boolean) => void;
  mockForce: "" | "slow" | "error" | "empty" | "stale";
  setMockForce: (m: "" | "slow" | "error" | "empty" | "stale") => void;
  breakGlassExpiresAt: number | null;
  setBreakGlassExpiresAt: (ts: number | null) => void;
  ctx: OpsRequestContext;
}

const OpsContext = createContext<OpsContextValue | null>(null);

export function OpsProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 10_000,
            retry: 1,
          },
        },
      })
  );

  const [persona, setPersona] = useState<StaffPersona>(STAFF_PERSONAS[6]!); // ops_admin default for preview
  const [signedIn, setSignedIn] = useState(true);
  const [ticket, setTicket] = useState("INC-1042");
  const [region, setRegion] = useState<EnvRegion>("all");
  const [density, setDensity] = useState<DensityMode>("default");
  const [utcTime, setUtcTime] = useState(true);
  const [pollingPaused, setPollingPaused] = useState(false);
  const [mockForce, setMockForce] = useState<"" | "slow" | "error" | "empty" | "stale">("");
  const [breakGlassExpiresAt, setBreakGlassExpiresAt] = useState<number | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("prismx_ops_state");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.ticket) setTicket(parsed.ticket);
        if (parsed.role) {
          const found = STAFF_PERSONAS.find((p) => p.role === parsed.role);
          if (found) setPersona(found);
        }
        if (parsed.density) setDensity(parsed.density);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        "prismx_ops_state",
        JSON.stringify({ ticket, role: persona.role, density })
      );
    } catch {
      // ignore
    }
  }, [ticket, persona.role, density]);

  const setPersonaByRole = (role: StaffRole) => {
    const found = STAFF_PERSONAS.find((p) => p.role === role);
    if (found) setPersona(found);
  };

  const ctx = useMemo<OpsRequestContext>(
    () => ({
      role: persona.role,
      actor: persona.email,
      ticket,
      mockForce,
    }),
    [persona, ticket, mockForce]
  );

  return (
    <Suspense fallback={null}>
      <NuqsAdapter>
      <QueryClientProvider client={queryClient}>
        <OpsContext.Provider
          value={{
            persona,
            setPersonaByRole,
            setPersona,
            signedIn,
            setSignedIn,
            ticket,
            setTicket,
            region,
            setRegion,
            density,
            setDensity,
            utcTime,
            setUtcTime,
            pollingPaused,
            setPollingPaused,
            mockForce,
            setMockForce,
            breakGlassExpiresAt,
            setBreakGlassExpiresAt,
            ctx,
          }}
        >
          {children}
          <Toaster theme="dark" position="bottom-right" richColors />
        </OpsContext.Provider>
      </QueryClientProvider>
    </NuqsAdapter>
    </Suspense>
  );
}

export function useOps() {
  const v = useContext(OpsContext);
  if (!v) throw new Error("useOps must be used inside OpsProvider");
  return v;
}

export function useCan(cap: Capability): boolean {
  const { persona } = useOps();
  return can(persona.role, cap);
}
