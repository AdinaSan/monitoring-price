import type { UseMutationResult } from "@tanstack/react-query";
import { OperatorForm } from "@/entities/operator";
import { useRegion } from "@/entities/region";
import type { CreateOperatorRequest, OperatorWithInvitation } from "@/shared/api";

interface CreateOperatorFormProps {
  id: string;
  mutation: UseMutationResult<OperatorWithInvitation, Error, CreateOperatorRequest>;
  onCreated: (issued: OperatorWithInvitation) => void;
}

/**
 * Новый оператор; регион по умолчанию — выбранный в шапке. Номер у оператора из архива — форма
 * предложит вернуть его: та же запись с историей, новая ссылка.
 */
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
      onSubmit={(body, onError) =>
        mutation.mutate({ ...body, restore_archived: false }, { onSuccess: onCreated, onError })
      }
      onRestore={(body, onError) =>
        mutation.mutate({ ...body, restore_archived: true }, { onSuccess: onCreated, onError })
      }
    />
  );
}
