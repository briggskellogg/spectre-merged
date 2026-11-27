-- Local-only investigation commands. No network endpoint or arbitrary code evaluation.
local commandPath = "C:/Users/FLP02/Documents/MineScape/SpectreMerge/runtime/range-command.txt"
local lastCommand = ""
local function valid(value) return value and value:IsValid() end
local function status()
    for _, className in ipairs({"World", "PlayerController", "GameModeBase", "Pawn"}) do
        local objects = FindAllOf(className) or {}
        print(string.format("[LocalRange] %s count=%d\n", className, #objects))
        for i, object in ipairs(objects) do
            if i <= 12 and valid(object) then
                print("[LocalRange] " .. object:GetFullName() .. "\n")
            end
        end
    end
end
local function controller()
    for _, pc in ipairs(FindAllOf("PlayerController") or {}) do
        if valid(pc) and not string.find(pc:GetFullName(), "Default__", 1, true) then return pc end
    end
    error("No live player controller")
end
local function command(value)
    print("[LocalRange] request=" .. value .. "\n")
    if value == "status" then status()
    elseif value == "dump" then DumpAllObjects()
    elseif value == "range" then
        local pc = controller()
        local statics = StaticFindObject("/Script/Engine.Default__GameplayStatics")
        assert(valid(statics), "GameplayStatics unavailable")
        statics:OpenLevel(pc, FName("/Game/Maps/Production/ShootingRange/ShootingRange_P"), true, "")
        print("[LocalRange] OpenLevel requested\n")
    elseif value == "console-range" then
        local pc = controller()
        pc:ConsoleCommand("open /Game/Maps/Production/ShootingRange/ShootingRange_P", true)
        print("[LocalRange] console travel requested\n")
    else error("Unknown local probe command") end
end
print("[LocalRange] probe loaded\n")
LoopAsync(1000, function()
    local file = io.open(commandPath, "r")
    if not file then return false end
    local text = file:read("*a")
    file:close()
    if text ~= lastCommand then
        lastCommand = text
        local value = text:match("^%d+:(%S+)")
        if value then
            ExecuteInGameThread(function()
                local ok, result = pcall(command, value)
                if not ok then print("[LocalRange] ERROR " .. tostring(result) .. "\n") end
            end)
        end
    end
    return false
end)
