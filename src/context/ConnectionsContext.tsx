import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { subscribeIncomingFollows, subscribeOutgoingFollows } from '../services/follows';
import { fetchUsersByIds } from '../services/users';
import type { Follow, PublicUser } from '../types';
import { useAuth } from './AuthContext';

interface ConnectionsContextValue {
  loading: boolean;
  friendUids: string[];
  friendProfiles: PublicUser[];
  incoming: Follow[];
  outgoing: Follow[];
  profiles: Record<string, PublicUser>;
}

const ConnectionsContext = createContext<ConnectionsContextValue | undefined>(undefined);

export function ConnectionsProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const uid = profile?.uid ?? null;

  const [incoming, setIncoming] = useState<Follow[]>([]);
  const [outgoing, setOutgoing] = useState<Follow[]>([]);
  const [profiles, setProfiles] = useState<Record<string, PublicUser>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid) {
      setIncoming([]);
      setOutgoing([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const stopIncoming = subscribeIncomingFollows(uid, (list) => {
      setIncoming(list);
      setLoading(false);
    });
    const stopOutgoing = subscribeOutgoingFollows(uid, (list) => {
      setOutgoing(list);
      setLoading(false);
    });

    return () => {
      stopIncoming();
      stopOutgoing();
    };
  }, [uid]);

  const friendUids = useMemo(() => {
    const ids = new Set<string>();
    incoming.forEach((follow) => {
      if (follow.status === 'accepted') ids.add(follow.fromUid);
    });
    outgoing.forEach((follow) => {
      if (follow.status === 'accepted') ids.add(follow.toUid);
    });
    return [...ids];
  }, [incoming, outgoing]);

  const pendingRequesterUids = useMemo(
    () => incoming.filter((follow) => follow.status === 'pending').map((follow) => follow.fromUid),
    [incoming],
  );

  // Load display names for friends and for people waiting on our answer.
  useEffect(() => {
    const needed = [...new Set([...friendUids, ...pendingRequesterUids])];
    if (needed.length === 0) return;

    let cancelled = false;
    fetchUsersByIds(needed)
      .then((users) => {
        if (cancelled) return;
        setProfiles((previous) => {
          const next = { ...previous };
          users.forEach((user) => {
            next[user.uid] = user;
          });
          return next;
        });
      })
      .catch((error) => console.warn('Could not load friend profiles', error));

    return () => {
      cancelled = true;
    };
  }, [friendUids.join('|'), pendingRequesterUids.join('|')]);

  const friendProfiles = useMemo(
    () => friendUids.map((friendUid) => profiles[friendUid]).filter((user): user is PublicUser => Boolean(user)),
    [friendUids, profiles],
  );

  const value = useMemo<ConnectionsContextValue>(
    () => ({ loading, friendUids, friendProfiles, incoming, outgoing, profiles }),
    [loading, friendUids, friendProfiles, incoming, outgoing, profiles],
  );

  return <ConnectionsContext.Provider value={value}>{children}</ConnectionsContext.Provider>;
}

export function useConnections(): ConnectionsContextValue {
  const context = useContext(ConnectionsContext);
  if (!context) throw new Error('useConnections must be used inside ConnectionsProvider');
  return context;
}
