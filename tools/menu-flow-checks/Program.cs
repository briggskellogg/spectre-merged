using System.Text.Json;
using System.Text.Json.Nodes;
using Processors.Processors;

string fixture = Path.GetFullPath(args[0]);
Directory.CreateDirectory(fixture);
string? old = Environment.GetEnvironmentVariable("SPECTRE_LOCAL_PRACTICE_ROOT");
Environment.SetEnvironmentVariable("SPECTRE_LOCAL_PRACTICE_ROOT", fixture);
Guid player = Guid.NewGuid();
Model.Party party = new(Guid.NewGuid(), [new(player, true, true, "TEAM0", false, 1)],
    "LOCAL", "custom", "tutorial", "", false, 1,
    customJson: "{\"mode\":\"ShootingRange\",\"map\":\"ShootingRange_P\"}");
string sessionId = Guid.NewGuid().ToString("N");
string started = DateTimeOffset.UtcNow.ToString("O");
void Session(string state = "menu", string consumed = "", int age = 0) => File.WriteAllText(
    Path.Combine(fixture, "local-launch-session.json"), JsonSerializer.Serialize(new {
        id = sessionId, state, consumedRequestId = consumed, startedUtc = started,
        heartbeatUtc = DateTimeOffset.UtcNow.AddSeconds(-age) }));
JsonNode Request() => JsonNode.Parse(File.ReadAllText(Path.Combine(fixture, "local-practice-request.json")))!;
void Check(bool condition, string message) { if (!condition) throw new Exception(message); }
void Reject(Action action) { try { action(); } catch (InvalidDataException) { return; } throw new Exception("Expected rejected launch"); }
try
{
    Session();
    Check(!File.Exists(Path.Combine(fixture, "local-practice-request.json")), "Opening menu must not travel");
    party.LobbyMode = "standard_casual";
    Reject(() => LocalPracticeLauncher.TryQueue(party, player));
    party.LobbyMode = "tutorial";
    Reject(() => LocalPracticeLauncher.TryQueue(party, Guid.NewGuid()));
    Session("range"); Reject(() => LocalPracticeLauncher.TryQueue(party, player));
    Session(age: 60); Reject(() => LocalPracticeLauncher.TryQueue(party, player));
    Session();
    Check(LocalPracticeLauncher.TryQueue(party, player), "Practice not routed");
    JsonNode first = Request();
    Check(first["sessionId"]!.GetValue<string>() == sessionId && first["map"]!.GetValue<string>() == LocalPracticeLauncher.Map, "Incorrect route");
    LocalPracticeLauncher.TryQueue(party, player);
    Check(Request()["id"]!.GetValue<string>() == first["id"]!.GetValue<string>(), "Duplicate click queued another travel");
    Session(consumed: first["id"]!.GetValue<string>());
    LocalPracticeLauncher.TryQueue(party, player);
    Check(Request()["id"]!.GetValue<string>() != first["id"]!.GetValue<string>(), "Returning to menu cannot reenter");
    string secondId = Request()["id"]!.GetValue<string>();
    sessionId = Guid.NewGuid().ToString("N"); Session();
    LocalPracticeLauncher.TryQueue(party, player);
    Check(Request()["id"]!.GetValue<string>() != secondId, "Stale launch request leaked between clients");
    Console.WriteLine("PASS: original-menu Practice routing; no automatic travel; unsupported mode/requester/closed/stale rejection; repeated-click deduplication; reentry; fresh-session isolation.");
    Console.WriteLine(fixture);
}
finally { Environment.SetEnvironmentVariable("SPECTRE_LOCAL_PRACTICE_ROOT", old); }
