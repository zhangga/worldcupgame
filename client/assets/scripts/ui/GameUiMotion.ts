import {
  Color,
  Label,
  Node,
  tween,
  Vec3,
} from "cc";
import { gameColor } from "./GameUiTheme";

const NORMAL_SCALE = new Vec3(1, 1, 1);
const PRESSED_SCALE = new Vec3(0.96, 0.96, 1);
const REWARD_SCALE = new Vec3(1.05, 1.05, 1);

export function playPressFeedback(node: Node): void {
  node.setScale(NORMAL_SCALE);
  tween(node)
    .to(0.06, { scale: PRESSED_SCALE })
    .to(0.1, { scale: NORMAL_SCALE })
    .start();
}

export function playRewardHighlight(node: Node): void {
  const label = node.getComponent(Label);
  const originalColor = label ? new Color(label.color) : null;

  node.setScale(NORMAL_SCALE);
  tween(node)
    .to(0.1, { scale: REWARD_SCALE })
    .to(0.16, { scale: NORMAL_SCALE })
    .start();

  if (!label || !originalColor) {
    return;
  }

  label.color = gameColor("accent");
  tween(label)
    .delay(0.2)
    .call(() => {
      label.color = originalColor;
    })
    .start();
}
