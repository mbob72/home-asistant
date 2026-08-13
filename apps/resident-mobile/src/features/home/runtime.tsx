import { createContext, useContext, useMemo, useState, type PropsWithChildren } from 'react';
import { useHomeList, useMobileRuntime } from '@home/mobile-foundation';

type ResidentHomeRuntime = {
  homeId: string;
  setHomeId: (homeId: string) => void;
  homes: ReturnType<typeof useHomeList>;
};

const ResidentHomeContext = createContext<ResidentHomeRuntime | undefined>(undefined);

export function ResidentHomeProvider({ children }: PropsWithChildren) {
  const runtime = useMobileRuntime();
  const homes = useHomeList({
    api: runtime.api,
    identity: runtime.identity,
    active: runtime.identityHydrated,
  });
  const [requestedHomeId, setRequestedHomeId] = useState('home-h01');
  const availableHomeIds = homes.data?.items.map((item) => item.home.id);
  const homeId = availableHomeIds?.includes(requestedHomeId)
    ? requestedHomeId
    : (availableHomeIds?.[0] ?? requestedHomeId);

  const value = useMemo(() => ({ homeId, setHomeId: setRequestedHomeId, homes }), [homeId, homes]);
  return <ResidentHomeContext.Provider value={value}>{children}</ResidentHomeContext.Provider>;
}

export function useResidentHome(): ResidentHomeRuntime {
  const value = useContext(ResidentHomeContext);
  if (!value) throw new Error('useResidentHome must be used inside ResidentHomeProvider');
  return value;
}
