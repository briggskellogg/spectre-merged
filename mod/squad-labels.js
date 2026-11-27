// Color identity follows the body when it moves or becomes player-controlled.
(function () {
    if (typeof GWorld === 'undefined') return 'Aux';
    const m = global.Merged, pc = m.controller;
    if (m.labels) { clearInterval(m.labels.timer); for (const label of m.labels.items) label.widget.RemoveFromParent(); }
    const labels = m.labels = { items: [], errors: [] };
    const roster = m.squad.concat(m.enemies);
    for (let index = 0; index < roster.length; index++) {
        const widget = UWidgetBlueprintLibrary.Create(GWorld, UJavascriptWidget, pc);
        const border = new UBorder(widget), text = new UTextBlock(widget);
        const background = new FLinearColor(); background.R = .015; background.G = .02; background.B = .025; background.A = .82;
        border.SetBrushColor(background);
        const pad = new FMargin(); pad.Left = pad.Right = 8; pad.Top = pad.Bottom = 3; border.SetPadding(pad);
        const font = text.Font; font.Size = 16; text.SetFont(font); text.SetJustification(1);
        const tint = new FSlateColor();
        if (index < 3) tint.SpecifiedColor = m.palette[index];
        else { const c = new FLinearColor(); c.R = 1; c.G = .5; c.B = .36; c.A = 1; tint.SpecifiedColor = c; }
        text.SetColorAndOpacity(tint); border.SetContent(text); widget.AddChild(border);
        const size = new FVector2D(); size.X = 210; size.Y = 30; widget.SetDesiredSizeInViewport(size);
        widget.SetVisibility(1); widget.AddToViewport(95);
        labels.items.push({ pawn: roster[index], index, widget, text, lastText: '' });
    }
    labels.timer = setInterval(() => {
        try {
            if (GWorld !== m.world || global.Merged !== m) { clearInterval(labels.timer); return; }
            const scale = UWidgetLayoutLibrary.GetViewportScale(GWorld), viewport = pc.GetViewportSize();
            for (const entry of labels.items) {
                const { pawn, index, widget, text } = entry;
                if (!IsValidUObject(pawn) || index === m.active || m.buy && m.buy.open) { widget.SetVisibility(1); continue; }
                const location = pawn.K2_GetActorLocation(); location.Z += 110;
                const projection = pc.ProjectWorldLocationToScreen(location, new FVector2D(), true);
                const position = projection.ScreenLocation;
                if (!projection.$ || !position || position.X < 0 || position.Y < 0 || position.X > viewport.SizeX || position.Y > viewport.SizeY) { widget.SetVisibility(1); continue; }
                position.X = position.X / scale - 105; position.Y = position.Y / scale - 30;
                widget.SetPositionInViewport(position, false); widget.SetVisibility(3);
                const down = m.combat && m.combat.down.has(pawn);
                const label = index < 3 ? m.colors[index].toUpperCase() : 'ENEMY ' + (index - 2) + (down ? ' / RESETTING' : ' / ' + Math.round(pawn.AvatarState.getHealth()) + ' HP');
                if (label !== entry.lastText) { text.SetText(LibText.Conv_StringToText(label)); entry.lastText = label; }
            }
        } catch (e) { if (labels.errors.length < 10) labels.errors.push(String(e)); }
    }, 40);
    return JSON.stringify({ ready: true, labels: labels.items.length });
})();
