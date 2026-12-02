export function calculateLeaguePoints(placement) {
  if (!Number.isInteger(placement) || placement < 1) return 0;
  if (placement === 1) return 8;
  if (placement === 2) return 6;
  if (placement === 3) return 4;
  if (placement === 4) return 3;
  if (placement <= 8) return 1;
  return 0;
}
