import { useParams } from "react-router";
import { OperatorProfile } from "@/widgets/operator-profile";

/** Страница `/operators/:id` (право `operators.view`): профиль оператора. */
export function OperatorProfilePage() {
  const { id = "" } = useParams();
  return <OperatorProfile operatorId={id} />;
}
