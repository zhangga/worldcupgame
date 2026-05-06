export type AppRouteName =
  | "boot"
  | "onboarding"
  | "match_center"
  | "player_home"
  | "prediction_detail"
  | "settlement";

export interface AppRoute {
  name: AppRouteName;
  params?: Record<string, string>;
}

export type AppMainRouteName = "match_center" | "player_home";

export type RouteListener = (route: AppRoute) => void;

export class AppRouter {
  private route: AppRoute = {
    name: "boot",
  };

  private listeners: RouteListener[] = [];

  public getCurrentRoute(): AppRoute {
    return this.route;
  }

  public navigate(route: AppRoute): void {
    this.route = route;
    this.listeners.forEach((listener) => listener(route));
  }

  public subscribe(listener: RouteListener): () => void {
    this.listeners = [...this.listeners, listener];

    return () => {
      this.listeners = this.listeners.filter((item) => item !== listener);
    };
  }
}

export function getPostLoginRoute(
  onboardingCompleted: boolean,
  mainRoute: AppMainRouteName = "match_center",
): AppRoute {
  return {
    name: onboardingCompleted ? mainRoute : "onboarding",
  };
}
