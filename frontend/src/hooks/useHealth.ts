import { useQuery } from "@tanstack/react-query";
import { transformerApi } from "@/services/transformerApi";

/** Polls backend health so the header can show an honest online/offline dot. */
export function useHealth() {
  return useQuery({
    queryKey: ["health"],
    queryFn: transformerApi.health,
    refetchInterval: 15_000,
    retry: 1,
    staleTime: 10_000,
  });
}
