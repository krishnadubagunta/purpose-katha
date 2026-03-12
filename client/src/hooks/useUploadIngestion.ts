import { useMutation, useQueryClient } from '@tanstack/react-query';
import { uploadIngestion } from '../api/ingestions';
import { queryKeys } from '../query/keys';

export const useUploadIngestion = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: uploadIngestion,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.ingestions });
    }
  });
};
