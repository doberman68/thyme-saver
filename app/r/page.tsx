import { Suspense } from "react";
import { RecipeLoader, RecipeSkeleton } from "@/components/RecipeLoader";

export default function RecipePage() {
  return (
    <Suspense fallback={<RecipeSkeleton />}>
      <RecipeLoader />
    </Suspense>
  );
}
