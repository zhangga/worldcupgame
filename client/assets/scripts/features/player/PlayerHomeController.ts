import { _decorator, Component, Label } from "cc";
import type { PlayerDto } from "../../services/api/ApiTypes";
import { formatPlayerProfile } from "./PlayerViewModel";

const { ccclass, property } = _decorator;

@ccclass("PlayerHomeController")
export class PlayerHomeController extends Component {
  @property(Label)
  public profileLabel: Label | null = null;

  private player: PlayerDto | null = null;

  public setPlayer(player: PlayerDto): void {
    this.player = player;
    this.render();
  }

  protected start(): void {
    this.render();
  }

  private render(): void {
    if (!this.profileLabel) {
      return;
    }

    this.profileLabel.string = this.player
      ? formatPlayerProfile(this.player)
      : "还没有创建球员";
  }
}

