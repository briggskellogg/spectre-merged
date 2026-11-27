// Practice buying for the three-body squad, using the original weapon catalogue.
(function () {
    if (typeof GWorld === 'undefined') return 'Aux';
    const m = global.Merged, pc = m.controller;
    if (m.buy && m.buy.open) m.buy.setOpen(false);
    if (m.buy && m.buy.widget) m.buy.widget.RemoveFromParent();
    const buy = m.buy = { open: false, target: m.active, lastToggle: -1, purchases: [], errors: [], entries: [] };
    const catalogue = LibGameplay.GetGameState(GWorld).GetShopItemsForPlayer(m.playerState);
    const seen = new Set();
    for (const offer of catalogue) for (const cls of offer.Weapons) {
        const cdo = cls.GetDefaultObject(), id = cdo.getWeaponId();
        if (seen.has(id)) continue;
        seen.add(id);
        const tag = cdo.GetWeaponTag();
        buy.entries.push({ id, cls, name: String(LibTagData.GetDisplayName(tag, false)), icon: LibTagData.GetBuyMenuDisplayIcon(tag, false) });
    }
    const color = (r, g, b, a = 1) => { const c = new FLinearColor(); c.R = r; c.G = g; c.B = b; c.A = a; return c; };
    const widget = buy.widget = UWidgetBlueprintLibrary.Create(GWorld, UJavascriptWidget, pc);
    const border = new UBorder(widget), column = new UVerticalBox(widget);
    border.SetBrushColor(color(.012, .018, .027, .98));
    const pad = new FMargin(); pad.Left = pad.Right = 20; pad.Top = pad.Bottom = 16;
    border.SetPadding(pad); border.SetContent(column); widget.AddChild(border);
    function text(value, size = 16) {
        const t = new UTextBlock(widget), font = t.Font; font.Size = size;
        t.SetFont(font); t.SetText(LibText.Conv_StringToText(value)); return t;
    }
    const title = text('SPECTRE MERGED  /  LOCAL ARMORY', 24); column.AddChildToVerticalBox(title);
    const subtitle = text('', 17); column.AddChildToVerticalBox(subtitle);
    const teamRow = new UHorizontalBox(widget); column.AddChildToVerticalBox(teamRow);
    function button(label, action) {
        const b = new UButton(widget); b.SetContent(text(label));
        b.SetBackgroundColor(color(.16, .21, .28));
        b.OnClicked.Add(() => { try { action(); } catch (e) { buy.errors.push(String(e)); status.SetText(LibText.Conv_StringToText('Could not equip this item.')); } });
        return b;
    }
    for (let i = 0; i < 3; i++) {
        const b = button(m.colors[i].toUpperCase(), () => { buy.target = i; buy.refresh(); });
        b.SetBackgroundColor(m.palette[i]); teamRow.AddChildToHorizontalBox(b);
    }
    const close = button('RETURN TO RANGE  [B]', () => buy.setOpen(false)); teamRow.AddChildToHorizontalBox(close);
    const grid = new UUniformGridPanel(widget), cellPad = new FMargin();
    cellPad.Left = cellPad.Right = cellPad.Top = cellPad.Bottom = 5;
    grid.SetSlotPadding(cellPad); column.AddChildToVerticalBox(grid);
    const status = text('Practice equipment is free. Purchases equip the selected character.', 16);
    buy.refresh = function () {
        subtitle.SetText(LibText.Conv_StringToText('EQUIPPING ' + m.colors[this.target].toUpperCase() + '   /   FREE PRACTICE EQUIPMENT'));
    };
    buy.purchase = function (entry) {
        const pawn = m.squad[this.target];
        if (!pawn || !pawn.IsAlive()) throw new Error('The selected teammate is unavailable.');
        const item = LibSpectreGameplay.SpawnActorFromClass(GWorld, entry.cls, pawn.GetTransform());
        if (!item) throw new Error('Weapon creation failed.');
        const result = pawn.TryReplaceItemAtSlotIndex(item, -1);
        if (!result.bItemWasAddedToInventory) { item.K2_DestroyActor(); throw new Error('Inventory rejected the weapon.'); }
        pawn.EquipItem(item, true, true, true);
        if (result.$ && result.$ !== item) result.$.K2_DestroyActor();
        buy.purchases.push({ color: m.colors[this.target], weapon: entry.id });
        if (buy.purchases.length > 30) buy.purchases.shift();
        subtitle.SetText(LibText.Conv_StringToText('EQUIPPING ' + m.colors[this.target].toUpperCase()));
        status.SetText(LibText.Conv_StringToText(entry.name + ' equipped on ' + m.colors[this.target] + '.'));
        return item;
    };
    buy.entries.forEach((entry, index) => {
        const b = button('', () => buy.purchase(entry)), content = new UVerticalBox(widget);
        const icon = new UImage(widget); icon.SetBrushFromTexture(entry.icon, true);
        const box = new USizeBox(widget); box.SetWidthOverride(240); box.SetHeightOverride(54); box.SetContent(icon);
        content.AddChildToVerticalBox(box); content.AddChildToVerticalBox(text(entry.name, 16));
        const footer = text('EQUIP  /  FREE', 12); content.AddChildToVerticalBox(footer);
        b.SetContent(content); grid.AddChildToUniformGrid(b, Math.floor(index / 4), index % 4);
    });
    const armorRow = new UHorizontalBox(widget); column.AddChildToVerticalBox(armorRow);
    for (const amount of [25, 50]) armorRow.AddChildToHorizontalBox(button((amount === 25 ? 'LIGHT' : 'HEAVY') + ' ARMOR  /  FREE', () => {
        const avatar = m.squad[buy.target].AvatarState;
        avatar.setArmorMax(amount); avatar.setArmor(amount);
        status.SetText(LibText.Conv_StringToText(amount + ' armor equipped on ' + m.colors[buy.target] + '.'));
    }));
    column.AddChildToVerticalBox(status);
    buy.setOpen = function (open) {
        if (this.open === open) return;
        this.open = open;
        if (open) {
            this.target = m.active;
            this.refresh();
            if (m.hud) m.hud.SetVisibility(1);
            widget.AddToViewport(200);
            const viewport = pc.GetViewportSize(), scale = UWidgetLayoutLibrary.GetViewportScale(GWorld);
            const width = viewport.SizeX / scale, height = viewport.SizeY / scale;
            const position = new FVector2D(), size = new FVector2D();
            size.X = Math.min(1180, width - 80); size.Y = Math.min(870, height - 80);
            position.X = (width - size.X) / 2; position.Y = (height - size.Y) / 2;
            widget.SetPositionInViewport(position, false); widget.SetDesiredSizeInViewport(size);
            UWidgetBlueprintLibrary.SetInputMode_GameAndUIEx(pc, widget, 0, false);
            pc.bShowMouseCursor = true; pc.SetIgnoreMoveInput(true); pc.SetIgnoreLookInput(true);
        } else {
            widget.RemoveFromParent();
            UWidgetBlueprintLibrary.SetInputMode_GameOnly(pc); UWidgetBlueprintLibrary.SetFocusToGameViewport();
            pc.bShowMouseCursor = false; pc.SetIgnoreMoveInput(false); pc.SetIgnoreLookInput(false);
            if (m.hud) m.hud.SetVisibility(3);
        }
    };
    const mapping = new FInputActionKeyMapping(); mapping.ActionName = 'TogglePurchaseMenu'; mapping.Key.KeyName = 'B';
    const settings = UInputSettings.GetInputSettings(); settings.RemoveActionMapping(mapping, true); settings.ForceRebuildKeymaps();
    return JSON.stringify({ ready: true, weapons: buy.entries.map(e => e.name), mode: 'Free local practice equipment' });
})();
