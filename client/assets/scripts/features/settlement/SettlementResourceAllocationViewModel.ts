import type {
  InventoryDto,
  SettlementClaimResponse,
} from "../../services/api/ApiTypes";

export interface SettlementResourceAllocationViewModel {
  trainingPoints: number;
  hasTrainingPoints: boolean;
  allocationEntryLabel: string;
  iconAssetId: string;
}

export function toSettlementResourceAllocationViewModel(
  input?: InventoryDto | SettlementClaimResponse,
): SettlementResourceAllocationViewModel {
  const inventory = isSettlementClaimResponse(input)
    ? input.inventory
    : input;
  const trainingPoints = inventory?.balances.training_point ?? 0;

  return {
    trainingPoints,
    hasTrainingPoints: trainingPoints > 0,
    allocationEntryLabel:
      trainingPoints > 0
        ? `可分配训练点 ${trainingPoints}`
        : "暂无可分配训练点",
    iconAssetId: "resource_training_point_badge_v1",
  };
}

function isSettlementClaimResponse(
  input?: InventoryDto | SettlementClaimResponse,
): input is SettlementClaimResponse {
  return Boolean(input && "reward" in input && "inventory" in input);
}
