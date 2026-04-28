import type {
  InventoryDto,
  MatchDto,
  PlayerDto,
  UserDto,
} from "../services/api/ApiTypes";
import type { AppRoute } from "./AppRouter";

export type AppPhase = "idle" | "booting" | "ready" | "error";

export interface AppErrorState {
  code?: string;
  message: string;
  requestId?: string;
}

export interface AppState {
  phase: AppPhase;
  loading: boolean;
  route: AppRoute;
  user?: UserDto;
  player?: PlayerDto;
  inventory?: InventoryDto;
  todayMatches: MatchDto[];
  serverTime?: string;
  error?: AppErrorState;
}

export type AppStateListener = (state: AppState) => void;

export class AppStore {
  private state: AppState = {
    phase: "idle",
    loading: false,
    route: {
      name: "boot",
    },
    todayMatches: [],
  };

  private listeners: AppStateListener[] = [];

  public getState(): AppState {
    return this.state;
  }

  public patch(patch: Partial<AppState>): void {
    this.state = {
      ...this.state,
      ...patch,
    };
    this.listeners.forEach((listener) => listener(this.state));
  }

  public subscribe(listener: AppStateListener): () => void {
    this.listeners = [...this.listeners, listener];
    listener(this.state);

    return () => {
      this.listeners = this.listeners.filter((item) => item !== listener);
    };
  }
}
