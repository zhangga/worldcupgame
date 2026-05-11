import {
  _decorator,
  Component,
  Label,
} from "cc";
import type { PlatformAdapter } from "../../services/platform/PlatformAdapter";
import {
  buildPosterPreviewModel,
  formatPosterPreviewText,
  type PosterFieldData,
  type PosterPreviewModel,
  type PosterTemplateId,
} from "./PosterTemplateCatalog";

const { ccclass, property } = _decorator;

export interface PosterMvpRuntime {
  platform?: PlatformAdapter;
}

@ccclass("PosterMvpEntry")
export class PosterMvpEntry extends Component {
  @property(Label)
  public titleLabel: Label | null = null;

  @property(Label)
  public previewLabel: Label | null = null;

  @property(Label)
  public statusLabel: Label | null = null;

  private platform: PlatformAdapter | null = null;

  private currentPoster: PosterPreviewModel | null = null;

  public configure(runtime: PosterMvpRuntime): void {
    this.platform = runtime.platform ?? null;
    this.showPromotionPosterPlaceholder();
  }

  public showPromotionPosterPlaceholder(): void {
    this.showPoster("poster_promotion_static");
  }

  public showMagicHitPosterPlaceholder(): void {
    this.showPoster("poster_magic_hit_static");
  }

  public showPkReportPosterPlaceholder(): void {
    this.showPoster("poster_pk_report_static");
  }

  public showPoster(
    templateId: PosterTemplateId,
    data?: Partial<PosterFieldData>,
  ): void {
    this.currentPoster = buildPosterPreviewModel(templateId, data);
    this.render();
  }

  public shareCurrentPosterPlaceholder(): void {
    if (!this.currentPoster) {
      this.showPromotionPosterPlaceholder();
    }

    if (!this.currentPoster) {
      return;
    }

    this.platform?.shareAppMessage({
      title: this.currentPoster.shareTitle,
      path: "/pages/index/index",
      query: this.currentPoster.shareQuery,
    });

    if (this.statusLabel) {
      this.statusLabel.string = "海报分享占位已准备";
    }
  }

  protected start(): void {
    if (!this.currentPoster) {
      this.showPromotionPosterPlaceholder();
    }

    this.render();
  }

  private render(): void {
    if (!this.currentPoster) {
      return;
    }

    if (this.titleLabel) {
      this.titleLabel.string = this.currentPoster.title;
    }

    if (this.previewLabel) {
      this.previewLabel.string = formatPosterPreviewText(this.currentPoster);
    }

    if (this.statusLabel) {
      this.statusLabel.string = "静态海报模板占位";
    }
  }
}
