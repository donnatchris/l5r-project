"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createContext,
  useContext,
  useMemo,
  useRef,
  type ComponentProps,
  type ReactNode,
} from "react";

type Leave = () => void;
type Guard = (leave: Leave) => boolean;

const SheetNavigation = createContext<{
  install: (guard: Guard) => () => void;
  intercept: Guard;
} | null>(null);

export function SheetNavigationProvider({ children }: { children: ReactNode }) {
  const guard = useRef<Guard>(null);
  const navigation = useMemo(
    () => ({
      install(handler: Guard) {
        guard.current = handler;
        return () => {
          if (guard.current === handler) guard.current = null;
        };
      },
      intercept(leave: Leave) {
        return guard.current?.(leave) ?? false;
      },
    }),
    [],
  );

  return <SheetNavigation.Provider value={navigation}>{children}</SheetNavigation.Provider>;
}

export function useSheetNavigation() {
  return useContext(SheetNavigation);
}

export function SheetLink({
  href,
  ...props
}: Omit<ComponentProps<typeof Link>, "href" | "onNavigate"> & { href: string }) {
  const navigation = useSheetNavigation();
  const router = useRouter();
  return (
    <Link
      href={href}
      {...props}
      onNavigate={(event) => {
        if (navigation?.intercept(() => router.push(href))) event.preventDefault();
      }}
    />
  );
}
