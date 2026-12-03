using YGOProbabilityCalculatorBlazor.Models;

namespace YGOProbabilityCalculatorBlazor.Services.CardEffects;

// Only maintained, catalog-verified passcodes and aliases establish a Danger!
// identity. Saved provenance, names and editable category metadata cannot do so.
internal static class DangerCardIdentity {
    internal static string? Resolve(Card card) {
        MaintainedCardEffect? maintained = card.ExternalCardId is int identity
            ? CardEffectRegistry.Default.Find(identity) : null;
        if (maintained?.Plan.Operation == DrawOperation.DangerReveal) {
            return maintained.CanonicalCardId.ToString(System.Globalization.CultureInfo.InvariantCulture);
        }
        if (card.IsDangerReveal) {
            throw new ArgumentException("Danger! reveal requires a verified canonical card ID or artwork alias.");
        }
        return null;
    }
}
