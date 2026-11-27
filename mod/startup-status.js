(function () {
    if (typeof GWorld === 'undefined') return 'Aux';
    try {
        const pc = LibGameplay.GetPlayerController(GWorld, 0);
        if (!pc) return JSON.stringify({ stage: 'loading' });
        const name = String(pc);
        if (name.includes('ShootingRangeController')) {
            if(global.localRangeNavigation&&global.localRangeNavigation.controller===pc&&global.localRangeNavigation.requested)
                return JSON.stringify({stage:'leaving-range'});
            const pawn = pc.K2_GetPawn();
            return JSON.stringify({ stage: pawn ? 'range' : 'range-loading', pawn: String(pawn), merged: !!global.Merged });
        }
        const lobby = USubsystemBlueprintLibrary.GetLocalPlayerSubsystem(pc, USpectrePragmaLobbySubsystem.StaticClass);
        const hud = pc.GetHUD(), container = hud && hud.GetMenuContainer();
        return JSON.stringify({ stage: lobby && lobby.IsLoggedIn() && String(container).includes('MainMenuContainer') ? 'menu' : 'welcome', container: String(container) });
    } catch (e) { return JSON.stringify({ stage: 'loading', detail: String(e) }); }
})();
