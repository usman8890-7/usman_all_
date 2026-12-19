import { useRoutes } from "react-router-dom";
import { Suspense } from "react";
import routes from "./config";
import SolidSpinner from "@/components/common/SolidSpinner";

function RouteLoadingFallback() {
  return (
    <div className="min-h-[50vh] w-full flex items-center justify-center">
      <SolidSpinner size="md" />
    </div>
  );
}

export function AppRoutes() {
  const element = useRoutes(routes);

  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      {element}
    </Suspense>
  );
}

export default AppRoutes;
