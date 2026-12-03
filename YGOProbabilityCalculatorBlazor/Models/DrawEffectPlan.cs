namespace YGOProbabilityCalculatorBlazor.Models;

// Versioned, bounded instruction set. V1 reserves the source, checks the complete
// batch, pays hand/hidden-deck costs, draws FIFO, mills unseen top cards, then
// performs mandatory hand removal. Optional zero counts preserve existing V1 plans.
// Schema 6 adds an optional search-only source, executed in a separate phase
// after all draws. A source cannot contain both operations.
// Definitions cannot smuggle callbacks into count-state equivalence or worker JSON;
// unsupported execution models still require a new compiler/interpreter.
public enum DrawOperation { Ordinary, DangerReveal }
public enum EffectExecutionModel { DrawSequenceV1 = 1, Unsupported = 2 }
[Flags]
public enum EffectCapabilities { None = 0, Draw = 1, OncePerTurn = 2, HandCost = 4, HiddenDeckCost = 8, MandatoryRemoval = 16, HiddenPostDrawMill = 32, FirstActivationOnly = 64, BlocksLaterDraws = 128, Search = 256, BoundedActivations = 512, SearchModes = 1024, MinimumHandSize = 2048, Excavation = 4096, RandomHandDiscard = 8192 }
public enum EffectSource { LegacySnapshot, BuiltIn, Custom }
public enum EffectSupport { ModeledWithinRules, Partial, Unmodeled }

public sealed record EffectProfile(
    EffectSource Source = EffectSource.LegacySnapshot,
    int? CanonicalCardId = null,
    int? Revision = null,
    string? Summary = null,
    EffectSupport Support = EffectSupport.Unmodeled,
    string? Limitations = null,
    EffectExecutionModel ExecutionModel = EffectExecutionModel.DrawSequenceV1
) {
    public static EffectProfile Legacy { get; } = new();

    public EffectProfile AsCustom() => new(EffectSource.Custom, CanonicalCardId, ExecutionModel: ExecutionModel);
}

public readonly record struct DrawEffectPlan(
    int? DrawCount,
    bool OncePerTurn,
    int HandCost,
    CardSelector HandCostSelector,
    int HiddenDeckCost,
    int RemovalCount,
    CardSelector RemovalSelector,
    PostDrawFailureBehavior FailureBehavior = PostDrawFailureBehavior.FailBranch,
    int HiddenPostDrawMill = 0,
    bool FirstActivationOnly = false,
    bool BlocksLaterDraws = false,
    SearchEffectPlan? Search = null,
    int? ActivationLimit = null,
    int MinimumHandSize = 0,
    ExcavationEffectPlan? Excavation = null,
    DrawOperation Operation = DrawOperation.Ordinary
) {
    public static DrawEffectPlan DangerReveal() => new(null, false, 0, CardSelector.Any, 0, 0, CardSelector.Any, Operation: DrawOperation.DangerReveal);

    public static DrawEffectPlan Draw(int count, bool oncePerTurn) => new(count, oncePerTurn, 0, CardSelector.Any, 0, 0, CardSelector.Any);

    public static DrawEffectPlan SearchCards(SearchEffectPlan search, bool oncePerTurn) =>
        new(null, oncePerTurn, 0, CardSelector.Any, 0, 0, CardSelector.Any, Search: search);

    public static DrawEffectPlan Excavate(int count, bool requiresNoPriorEffectDraw = false) =>
        new(null, true, 0, CardSelector.Any, 0, 0, CardSelector.Any, Excavation: new(count, requiresNoPriorEffectDraw));

    public EffectCapabilities Capabilities => (DrawCount is null && Operation == DrawOperation.Ordinary ? EffectCapabilities.None : EffectCapabilities.Draw)
        | (Operation == DrawOperation.DangerReveal ? EffectCapabilities.RandomHandDiscard : EffectCapabilities.None)
        | ((DrawCount is not null || Search is not null || Excavation is not null) && OncePerTurn ? EffectCapabilities.OncePerTurn : EffectCapabilities.None)
        | (Search is not null ? EffectCapabilities.Search : EffectCapabilities.None)
        | (Excavation is not null ? EffectCapabilities.Excavation : EffectCapabilities.None)
        | (ActivationLimit is not null ? EffectCapabilities.BoundedActivations : EffectCapabilities.None)
        | (Search?.Modes is not null ? EffectCapabilities.SearchModes : EffectCapabilities.None)
        | (MinimumHandSize > 0 ? EffectCapabilities.MinimumHandSize : EffectCapabilities.None)
        | (HandCost > 0 ? EffectCapabilities.HandCost : EffectCapabilities.None)
        | (HiddenDeckCost > 0 ? EffectCapabilities.HiddenDeckCost : EffectCapabilities.None)
        | (HiddenPostDrawMill > 0 ? EffectCapabilities.HiddenPostDrawMill : EffectCapabilities.None)
        | (FirstActivationOnly ? EffectCapabilities.FirstActivationOnly : EffectCapabilities.None)
        | (BlocksLaterDraws ? EffectCapabilities.BlocksLaterDraws : EffectCapabilities.None)
        | (RemovalCount > 0 ? EffectCapabilities.MandatoryRemoval : EffectCapabilities.None);

    public int MaximumActivations => ActivationLimit ?? (OncePerTurn ? 1 : int.MaxValue);

    public bool HasActivationRestrictions => FirstActivationOnly || BlocksLaterDraws || MinimumHandSize > 0;

    // These rules inspect the changing search hand or per-mode allowances;
    // they cannot use the simple optional-substitution projection.
    public bool RequiresSearchResolution => Search is not null
        && (RequiresHandResolution || Search.Modes is { Count: > 0 } || MinimumHandSize > 0);

    public bool RequiresHandResolution => Operation == DrawOperation.DangerReveal || HandCost > 0 || RemovalCount > 0;

    // Mode selectors remain authored inputs even when their derived union is Any.
    public IEnumerable<CardSelector> EnumerateSelectors() {
        yield return HandCostSelector;
        yield return RemovalSelector;
        if (Search is { } search) {
            foreach (CardSelector selector in search.EnumerateSelectors()) {
                yield return selector;
            }
        }
    }

    public IEnumerable<string> EnumerateCategoryIdentities() => EnumerateSelectors()
        .SelectMany(selector => selector.CategoryIdentities)
        .Distinct(StringComparer.Ordinal);

    public DrawEffectPlan TransformSelectors(Func<CardSelector, CardSelector> transform) => this with {
        HandCostSelector = transform(HandCostSelector),
        RemovalSelector = transform(RemovalSelector),
        Search = Search?.TransformSelectors(transform)
    };

    public DrawEffectPlan RenameCategory(string previous, string replacement) =>
        TransformSelectors(selector => selector.RenameCategory(previous, replacement));

    public string Describe() {
        if (Operation == DrawOperation.DangerReveal) {
            return "Reveal and discard one random hand card. If its identity differs, remove this source from hand and draw one.";
        }
        if (DrawCount is null && Search is null && Excavation is null) {
            return "No effect";
        }

        string summary = Excavation is { } excavation
            ? $"Excavate {excavation.Count}; add 1; highest-count eligible excavation only, after draws and before searches"
            : Search is null ? $"Draw {DrawCount}" : "Search 1 from deck; flexible target choice";
        if (Excavation?.RequiresNoPriorEffectDraw == true) {
            summary += "; unavailable after an effect draw";
        }
        if (HandCost > 0) {
            summary = $"Remove {HandCost} eligible card(s) from hand; " + summary;
        }
        if (HiddenDeckCost > 0) {
            summary = $"Banish {HiddenDeckCost} unseen deck cards; " + summary;
        }
        if (HiddenPostDrawMill > 0) {
            summary += $"; send {HiddenPostDrawMill} unseen top deck cards to the GY";
        }
        if (RemovalCount > 0) {
            summary += $"; remove {RemovalCount} eligible card(s) from hand";
        }

        if (FirstActivationOnly) {
            summary += "; first draw activation only";
        }
        if (BlocksLaterDraws) {
            summary += "; no further draws";
        }

        if (MinimumHandSize > 0) {
            summary += $"; at least {MinimumHandSize} cards in hand before activation";
        }
        if (Search?.Modes is not null) {
            summary += "; separate activation allowance for each mode";
        }

        return summary + (ActivationLimit is int limit ? $"; up to {limit} activations per entry"
            : OncePerTurn ? "; once per turn" : "");
    }
}
