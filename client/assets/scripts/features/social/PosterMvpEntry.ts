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
import {
  trackPosterGenerated,
  type SocialTelemetryTracker,
} from "./SocialTelemetry";
import {
  generateAndSavePoster,
  getPosterImageSaveErrorMessage,
  getPosterRuntimeErrorMessage,
  savePosterImageToAlbum,
  toPosterShareRequest,
  type PosterImageSaveResult,
  type PosterRuntimeApi,
  type SavedPosterRuntimeResult,
} from "./PosterRuntimeFlow";

const { ccclass, property } = _decorator;

export interface PosterMvpRuntime {
  api?: PosterRuntimeApi;
  platform?: PlatformAdapter;
  telemetry?: SocialTelemetryTracker;
  getTelemetryContext?: () => {
    userId?: string;
    playerId?: string;
  };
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

  private currentRuntimePoster: SavedPosterRuntimeResult | null = null;

  private currentTemplateId: PosterTemplateId = "poster_promotion_static";

  private api: PosterRuntimeApi | null = null;

  private telemetry: SocialTelemetryTracker | undefined;

  private getTelemetryContext: (() => { userId?: string; playerId?: string }) | null =
    null;

  public configure(runtime: PosterMvpRuntime): void {
    this.api = runtime.api ?? null;
    this.platform = runtime.platform ?? null;
    this.telemetry = runtime.telemetry;
    this.getTelemetryContext = runtime.getTelemetryContext ?? null;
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
    this.currentTemplateId = templateId;
    this.currentRuntimePoster = null;
    this.currentPoster = buildPosterPreviewModel(templateId, data);
    void trackPosterGenerated(
      {
        ...this.getTelemetryContext?.(),
        templateId,
        posterId: `${templateId}_preview`,
        status: "preview",
      },
      this.telemetry,
    );
    this.render();
  }

  public shareCurrentPosterPlaceholder(): void {
    void this.generateSaveAndShareCurrentPoster();
  }

  public async generateSaveAndShareCurrentPoster(): Promise<void> {
    if (!this.currentPoster) {
      this.showPromotionPosterPlaceholder();
    }

    if (!this.currentPoster) {
      return;
    }

    if (!this.api) {
      this.platform?.shareAppMessage({
        title: this.currentPoster.shareTitle,
        path: "/pages/index/index",
        query: this.currentPoster.shareQuery,
      });

      if (this.statusLabel) {
        this.statusLabel.string = "海报分享已准备";
      }
      return;
    }

    if (this.statusLabel) {
      this.statusLabel.string = "海报生成中";
    }

    const result = await generateAndSavePoster({
      api: this.api,
      templateId: this.currentTemplateId,
      sourceScene: this.currentPoster.template.type,
      posterData: toRuntimePosterData(this.currentPoster.data),
    });

    if (!result.ok) {
      if (this.statusLabel) {
        this.statusLabel.string = getPosterRuntimeErrorMessage(result);
      }
      return;
    }

    this.currentRuntimePoster = result.poster;
    const imageSaveResult = await savePosterImageToAlbum(
      this.platform,
      result.poster,
    );
    this.platform?.shareAppMessage(toPosterShareRequest(result.poster));

    void trackPosterGenerated(
      {
        ...this.getTelemetryContext?.(),
        templateId: this.currentTemplateId,
        posterId: result.poster.posterMeta.id,
        status: "saved",
      },
      this.telemetry,
    );

    if (this.statusLabel) {
      this.statusLabel.string = getPosterRuntimeStatusText(
        result.poster.idempotent,
        imageSaveResult,
      );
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
      this.statusLabel.string = this.currentRuntimePoster
        ? "海报已保存，可分享"
        : "海报模板已准备";
    }
  }
}

function toRuntimePosterData(
  data: PosterFieldData,
): Record<string, string> {
  const result: Record<string, string> = {};

  Object.keys(data).forEach((key) => {
    const value = data[key as keyof PosterFieldData];

    if (typeof value === "string") {
      result[key] = value;
    }
  });

  return result;
}

function getPosterRuntimeStatusText(
  idempotent: boolean,
  imageSaveResult: PosterImageSaveResult,
): string {
  if (imageSaveResult.ok) {
    return idempotent ? "海报已保存到相册，可再次分享" : "海报已保存到相册，可分享";
  }

  return `海报已生成，可分享；${getPosterImageSaveErrorMessage(imageSaveResult)}`;
}
