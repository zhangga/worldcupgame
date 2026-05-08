import type {
  InventoryDto,
  SettlementClaimResponse,
} from "../../services/api/ApiTypes";

export interface SettlementResourceAllocationViewModel {
  trainingPoints: number;
  hasTrainingPoints: boolean;
  allocationEntryLabel: string;
  placeholderAssetId: string;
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
    placeholderAssetId: "placeholder_training_point_badge",
  };
}

function isSettlementClaimResponse(
  input?: InventoryDto | SettlementClaimResponse,
): input is SettlementClaimResponse {
  return Boolean(input && "settlement" in input && "inventory" in input);
}
