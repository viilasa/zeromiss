import { useQuery } from '@tanstack/react-query';
import { appApi } from './appApi.ts';
import { useAuth } from './auth.tsx';

export function useMe() {
  const { session } = useAuth();
  return useQuery({
    queryKey: ['me', session?.user.id],
    queryFn: appApi.me,
    enabled: Boolean(session),
    staleTime: 30_000,
  });
}
