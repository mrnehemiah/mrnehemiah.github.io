// ZUNE Marketplace MFA is temporarily disabled by product decision.
// Keep these exports for compatibility with existing module imports.
export async function verifyOptionalMfa() {
  return { enabled: false, disabled: true };
}

export async function mountOptionalMfa(container) {
  if (!container) return;
  container.textContent = "2FA imezimwa kwa muda. Haifanyi kazi kwa sasa.";
}
