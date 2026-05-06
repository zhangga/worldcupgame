import { _decorator, Component, Label } from "cc";
import type { ApiClient } from "../../services/api/ApiClient";
import type {
  MatchDto,
  PlayerDto,
} from "../../services/api/ApiTypes";

const { ccclass, property } = _decorator;

export interface MatchListItemViewModel {
  id: string;
  title: string;
  kickoffAt: string;
  status: string;
  locked: boolean;
}

export function toMatchListItemViewModel(
  match: MatchDto,
  serverTime: string,
): MatchListItemViewModel {
  return {
    id: match.id,
    title: `${match.homeTeam.name} vs ${match.awayTeam.name}`,
    kickoffAt: match.kickoffAt,
    status: match.status,
    locked: new Date(serverTime) >= new Date(match.lockAt),
  };
}

export interface MatchCenterRuntime {
  api: ApiClient;
  onOpenPlayerHome?: () => void;
}

export interface MatchCenterState {
  loading: boolean;
  matches: readonly MatchDto[];
  serverTime?: string;
  player?: PlayerDto;
}

@ccclass("MatchCenterEntry")
export class MatchCenterEntry extends Component {
  @property(Label)
  public titleLabel: Label | null = null;

  @property(Label)
  public matchListLabel: Label | null = null;

  @property(Label)
  public emptyLabel: Label | null = null;

  private api: ApiClient | null = null;

  private onOpenPlayerHome: (() => void) | null = null;

  private state: MatchCenterState = {
    loading: true,
    matches: [],
  };

  public configure(runtime: MatchCenterRuntime): void {
    this.api = runtime.api;
    this.onOpenPlayerHome = runtime.onOpenPlayerHome ?? null;
  }

  public setState(state: MatchCenterState): void {
    this.state = state;
    this.render();
  }

  public openPlayerHome(): void {
    this.onOpenPlayerHome?.();
  }

  protected start(): void {
    this.render();
  }

  private render(): void {
    if (this.titleLabel) {
      this.titleLabel.string = this.state.player
        ? `${this.state.player.name} 的今日赛程`
        : "今日赛程";
    }

    if (this.matchListLabel) {
      this.matchListLabel.string = this.getMatchListText();
    }

    if (this.emptyLabel) {
      this.emptyLabel.string =
        !this.state.loading && this.state.matches.length === 0
          ? "今天暂无可预测比赛"
          : "";
    }
  }

  private getMatchListText(): string {
    if (this.state.loading) {
      return "赛程加载中";
    }

    if (!this.state.serverTime || this.state.matches.length === 0) {
      return "";
    }

    return this.state.matches
      .map((match, index) => {
        const item = toMatchListItemViewModel(match, this.state.serverTime || "");
        const lockText = item.locked ? "已锁盘" : "可预测";

        return `${index + 1}. ${item.title} · ${lockText}`;
      })
      .join("\n");
  }
}
