// Reuse the original throw, collision, and spawn validation for local squad pucks.
(function () {
    if (typeof GWorld === 'undefined') return 'Aux';
    const m = global.Merged;
    if (!m) throw new Error('Create the squad first.');
    const pc = m.controller, ps = m.playerState;
    const makeColor = (r, g, b, a = 1) => { const c = new FLinearColor(); c.R = r; c.G = g; c.B = b; c.A = a; return c; };
    m.palette = [makeColor(1, .72, .03), makeColor(1, .035, .025), makeColor(.025, .24, 1)];
    const material = UMaterialInstanceConstant.Load('/Game/Shared/MaterialInstances/MI_Unlit.MI_Unlit');
    const getPuck = p => Array.from(p.AvatarState.GetAllInventoryItems().OutItems)
        .find(item => String(item).includes('BP_RedeployThrow_Equipment'));
    const template = getPuck(m.squad[0]);
    if (!template || !material) throw new Error('Original puck assets are unavailable.');
    m.puckItems = m.squad.map(p => {
        let item = getPuck(p);
        if (!item) {
            item = LibSpectreGameplay.SpawnActorFromClass(GWorld, template.GetClass(), p.GetTransform());
            if (!p.TryReplaceItemAtSlotIndex(item, -1).bItemWasAddedToInventory) throw new Error('Puck inventory grant failed.');
        }
        const tint = item.ItemMesh.CreateDynamicMaterialInstance(0, material);
        return { item, tint };
    });
    const pucks = m.pucks = { flights: new Map(), landings: [], errors: [], lastSelection: '', lastToggle: -1 };
    m.selectNextPuck = function () {
        this.selectedPuck = [0, 1, 2].find(i => i !== this.active && i !== this.selectedPuck);
        return this.selectedPuck;
    };
    if (m.hud) m.hud.RemoveFromParent();
    const hud = m.hud = UWidgetBlueprintLibrary.Create(GWorld, UJavascriptWidget, pc);
    const border = new UBorder(hud), column = new UVerticalBox(hud);
    border.SetBrushColor(makeColor(.018, .024, .035, .86));
    const padding = new FMargin(); padding.Left = padding.Right = 14; padding.Top = padding.Bottom = 10;
    border.SetPadding(padding); border.SetContent(column); hud.AddChild(border);
    const rows = [];
    for (let i = 0; i < 4; i++) {
        const row = new UTextBlock(hud), font = row.Font; font.Size = i === 0 ? 20 : 16;
        row.SetFont(font); column.AddChildToVerticalBox(row); rows.push(row);
    }
    rows[0].SetText(LibText.Conv_StringToText('SPECTRE MERGED'));
    rows[3].SetText(LibText.Conv_StringToText('X  Cycle squad    V  Equip puck    R  Change color\nLeft click  Throw    B  Buy'));
    hud.SetVisibility(3); hud.AddToViewport(100);
    const position = new FVector2D(); position.X = 28; position.Y = 55;
    const size = new FVector2D(); size.X = 560; size.Y = 145;
    hud.SetPositionInViewport(position, false); hud.SetDesiredSizeInViewport(size);
    function setRow(row, text, color) {
        row.SetText(LibText.Conv_StringToText(text));
        const slate = new FSlateColor(); slate.SpecifiedColor = color; row.SetColorAndOpacity(slate);
    }
    m.updatePucks = function () {
        const selection = this.active + ':' + this.selectedPuck;
        if (pucks.lastSelection !== selection) {
            pucks.lastSelection = selection;
            this.puckItems[this.active].tint.SetVectorParameterValue('Emissive Color', this.palette[this.selectedPuck]);
            setRow(rows[1], 'CONTROLLING  ' + this.colors[this.active].toUpperCase(), this.palette[this.active]);
            setRow(rows[2], 'PUCK  ' + this.colors[this.selectedPuck].toUpperCase() + '  /  moves ' + this.colors[this.selectedPuck] + ' teammate', this.palette[this.selectedPuck]);
        }
        const projectile = ps.GetActiveRedeployActor();
        for (const actor of pucks.flights.keys()) {
            if (!IsValidUObject(actor) || actor.IsActorBeingDestroyed()) pucks.flights.delete(actor);
        }
        if (projectile && String(projectile).includes('GAP_RedeployThrowProjectile') && !pucks.flights.has(projectile)) {
            const target = this.selectedPuck;
            pucks.flights.set(projectile, { target, thrower: this.active });
            if (projectile.Mesh) {
                const tint = projectile.Mesh.CreateDynamicMaterialInstance(0, material);
                tint.SetVectorParameterValue('Emissive Color', this.palette[target]);
            }
            if (projectile.NiagaraTrail) projectile.NiagaraTrail.SetColorParameter('Color', this.palette[target]);
        }
    };
    LibDuality.SpawnRedeployDiscForPlayer = function (owner, sourceItem, discClass, location) {
        if (owner !== ps) return null;
        const projectile = ps.GetActiveRedeployActor();
        const flight = pucks.flights.get(projectile) || { target: m.selectedPuck, thrower: m.active };
        pucks.flights.delete(projectile);
        const target = m.squad[flight.target];
        if (!target || !target.IsAlive() || flight.target === flight.thrower) return null;
        const before = target.K2_GetActorLocation();
        const finalLocation = LibDuality.TryDeployPawnToLocation(target, location, projectile ? [projectile] : []);
        if (!finalLocation) return null;
        pucks.landings.push({ color: m.colors[flight.target], before: String(before), after: String(target.K2_GetActorLocation()) });
        if (pucks.landings.length > 30) pucks.landings.shift();
        // The original completion delegate expects a redeploy-disc actor.
        // Its server state machine is unnecessary for an immediate local teleport.
        const transform = target.GetTransform(); transform.Translation = finalLocation;
        const thrower = m.squad[flight.thrower];
        const disc = LibSpectreGameplay.SpawnActorFromClass(GWorld, discClass, transform, thrower, thrower, 1);
        if (disc) {
            disc.PawnToRedeploy = target; disc.PawnDeployLocation = location; disc.RedeployStatus = 1;
            disc.SetLifeSpan(1);
        }
        return disc;
    };
    m.updatePucks();
    return JSON.stringify({ ready: true, pucks: m.puckItems.map(p => String(p.item)), selection: m.colors[m.selectedPuck] });
})();
