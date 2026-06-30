import { useQuery } from "@tanstack/react-query";
import { transformerApi } from "@/services/transformerApi";

/** Field merge policies, cached aggressively (they never change at runtime). */
export function usePolicies() {
  return useQuery({
    queryKey: ["policies"],
    queryFn: transformerApi.policies,
    staleTime: Infinity,
    retry: 1,
  });
}
