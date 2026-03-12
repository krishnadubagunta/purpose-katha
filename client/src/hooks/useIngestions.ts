import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchIngestions, requeueIngestion, uploadIngestion } from '../api/ingestions';
import { queryKeys } from '../query/keys';
import type { IngestionListItem } from '../types';

export const useIngestions = (initialIngestions: IngestionListItem[]) => {
  const queryClient = useQueryClient();

  const ingestionQuery = useQuery({
    queryKey: queryKeys.ingestions,
    queryFn: fetchIngestions,
    initialData: initialIngestions,
    staleTime: 2_000,
    refetchInterval: 5_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true
  });

  const uploadMutation = useMutation({
    mutationFn: uploadIngestion,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.ingestions });
    }
  });

  const requeueMutation = useMutation({
    mutationFn: requeueIngestion,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.ingestions });
    }
  });

  return {
    ingestionQuery,
    uploadMutation,
    requeueMutation
  };
};
