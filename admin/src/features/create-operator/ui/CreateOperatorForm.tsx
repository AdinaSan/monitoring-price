import type { UseMutationResult } from "@tanstack/react-query";
import { OperatorForm } from "@/entities/operator";
import { useRegion } from "@/entities/region";
import type { CreateOperatorRequest, OperatorWithInvitation } from "@/shared/api";

interface CreateOperatorFormProps {
  id: string;
  mutation: UseMutationResult<OperatorWithInvitation, Error, CreateOperatorRequest>;
  onCreated: (issued: OperatorWithInvitation) => void;
}

/** Новый оператор; регион по умолчанию — выбранный в шапке. */
export function CreateOperatorForm({ id, mutation, onCreated }: CreateOperatorFormProps) {
  const { regionId } = useRegion();
  return (
    <OperatorForm
      id={id}
      defaultValues={{
        full_name: "",
        phone: "",
        region_ids: regionId ? [regionId] : [],
        all_regions: false,
      }}
      onSubmit={(body, onError) => mutation.mutate(body, { onSuccess: onCreated, onError })}
    />
  );
}
