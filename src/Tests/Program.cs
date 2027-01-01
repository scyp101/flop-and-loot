using System.Text.RegularExpressions;
// Checks that need no save run always. Pass a folder that holds a profile.sav and save_N.sav to test the reader too:
//   dotnet run --project src/Tests -- "C:\path\to\a\copy"
// Pass two folders from two players to also compare the co-op rules with the save parser.
using System.Text.Json;
using lib.remnant2.analyzer;
using FlopAndLoot.Core;

int failed = 0;
void Check(string name, bool ok, string detail = "")
{
    Console.WriteLine($"{(ok ? "ok  " : "FAIL")} {name} {detail}");
    if (!ok) failed++;
}

string www = Path.Combine(AppContext.BaseDirectory, "../../../../App/wwwroot");
JsonElement[] items = JsonSerializer.Deserialize<JsonElement[]>(File.ReadAllText(Path.Combine(www, "items.json")))!;
HashSet<string> ids = items.Select(x => x.GetProperty("i").GetString()!).ToHashSet();
Check("item list", items.Length == 849 && ids.Count == 849, $"{items.Length} items");
Check("every item has a how to get", items.All(x => x.GetProperty("h").GetString()!.Length > 5));
Check("every item is known to the parser", ids.All(ItemDb.HasItem), string.Join(", ", ids.Where(x => !ItemDb.HasItem(x))));
string[] shared = items.Where(x => x.TryGetProperty("x", out _)).SelectMany(x => x.GetProperty("x").EnumerateArray()).Select(x => x.GetString()!).ToArray();
Check("shared choices name real items", shared.Length > 0 && shared.All(ids.Contains));

JsonElement[] extras = JsonSerializer.Deserialize<JsonElement[]>(File.ReadAllText(Path.Combine(www, "extras.json")))!;
Check("extras", extras.Length == 269 && !extras.Any(x => ids.Contains(x.GetProperty("i").GetString()!)), $"{extras.Length} items");

// ---------- file actions: what the page may and may not write ----------
string box = Directory.CreateTempSubdirectory().FullName, backup = Path.Combine(box, "2026-12-30 15.05 - Test - 1 items");
Directory.CreateDirectory(Path.Combine(box, "live")); Directory.CreateDirectory(Path.Combine(box, "other"));
File.WriteAllText(Path.Combine(box, "live/profile.sav"), "live"); File.WriteAllText(Path.Combine(box, "other/x.txt"), "x");
bool Refused(Action a) { try { a(); return false; } catch (UnauthorizedAccessException) { return true; } }
FileActions.Mkdir(backup + " - incomplete");
FileActions.CopyFile(Path.Combine(box, "live/profile.sav"), Path.Combine(backup + " - incomplete", "profile.sav"));
FileActions.Rename(backup + " - incomplete", backup);
Check("backup is written", File.ReadAllText(Path.Combine(backup, "profile.sav")) == "live");
FileActions.CopyFile(Path.Combine(backup, "profile.sav"), Path.Combine(box, "live/profile.sav"));
File.WriteAllText(Path.Combine(backup, "save_0.sav"), "new"); File.WriteAllText(Path.Combine(box, "live/save_0.sav"), "old");
bool stopped = false;
using (File.Open(Path.Combine(box, "live/save_0.sav"), FileMode.Open, FileAccess.Read, FileShare.Read))
    try { FileActions.CopyFile(Path.Combine(backup, "save_0.sav"), Path.Combine(box, "live/save_0.sav")); } catch (Exception e) when (e is IOException or UnauthorizedAccessException) { stopped = true; }
Check("a restore that fails leaves the old save whole", stopped && File.ReadAllText(Path.Combine(box, "live/save_0.sav")) == "old" && Directory.GetFiles(Path.Combine(box, "live")).Length == 2);
FileActions.CopyFile(Path.Combine(backup, "save_0.sav"), Path.Combine(box, "live/save_0.sav"));
Check("a restore replaces the save and leaves nothing behind", File.ReadAllText(Path.Combine(box, "live/save_0.sav")) == "new" && Directory.GetFiles(Path.Combine(box, "live")).Length == 2 && File.GetLastWriteTimeUtc(Path.Combine(box, "live/save_0.sav")) == File.GetLastWriteTimeUtc(Path.Combine(backup, "save_0.sav")));
Check("copy outside backup and save folders is refused", Refused(() => FileActions.CopyFile(Path.Combine(box, "live/profile.sav"), Path.Combine(box, "other/a.sav"))));
Check("other file types in the save folder are refused", Refused(() => FileActions.CopyFile(Path.Combine(box, "other/x.txt"), Path.Combine(box, "live/x.dll"))));
Check("path tricks are refused", Refused(() => FileActions.CopyFile(Path.Combine(box, "live/profile.sav"), backup + "/../other/a.txt")));
Check("rename of other folders is refused", Refused(() => FileActions.Rename(Path.Combine(box, "other"), backup + "x")));

bool NoFolder(string p) { try { FileActions.Existing(p); return false; } catch (DirectoryNotFoundException) { return true; } }
Check("only folders can be opened", NoFolder(Path.Combine(box, "other/x.txt")) && NoFolder(Path.Combine(box, "other/x.txt") + "/") && !NoFolder(box));

// ---------- updater, against a made-up GitHub ----------
byte[] setup = [1, 2, 3, 4];
string sum = Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(setup)).ToLowerInvariant();
byte[] Text(string t) => System.Text.Encoding.UTF8.GetBytes(t);
string Release(string v, string host = Updater.Releases + "/download/") => JsonSerializer.Serialize(new
{
    tag_name = "v" + v,
    assets = new[] { $"flop-and-loot_v{v}_setup.exe", "SHA256SUMS.txt" }.Select(n => new { name = n, browser_download_url = $"{host}v{v}/{n}" }),
});
Updater Make(string release, string sums) => new(new HttpClient(new Fake(u =>
    u.Contains("api.github.com") ? release == "" ? null : Text(release) : u.EndsWith(".txt") ? Text(sums) : setup)), new Version("1.0.0.0"));
async Task<bool> Fails(Func<Task> a) { try { await a(); return false; } catch (InvalidDataException) { return true; } }
string good = $"0000  flop-and-loot_v1.1.0_portable.zip\n{sum}  flop-and-loot_v1.1.0_setup.exe\n";
Check("no release yet", await Make("", good).Check() == null);
Check("same version is no update", await Make(Release("1.0.0"), good).Check() == null);
Check("older version is no update", await Make(Release("0.9.0"), good).Check() == null);
Update? update = await Make(Release("1.1.0"), good).Check();
Check("newer version is found", update?.Version == "1.1.0");
string file = await Make("", good).Download(update!, box);
Check("installer is downloaded", File.ReadAllBytes(file).SequenceEqual(setup));
Check("changed installer is refused and removed", await Fails(() => Make("", good.Replace(sum, new string('0', 64))).Download(update!, box)) && !File.Exists(file));
Check("missing checksum is refused", await Fails(() => Make("", "").Download(update!, box)));
Check("other download address is refused", await Fails(() => Make(Release("1.1.0", "https://example.com/"), good).Check()));
Check("address that leads elsewhere is refused", await Fails(() => Make(Release("1.1.0", Updater.Releases + "/download/../../../other/app/releases/download/"), good).Check()));

// ---------- prisms: what the game really did ----------
// A prism that a player levelled from 0 to 23 in the game. Same seed and same fragments fed, so the rules have to end on the seed that the game saved.
(string Pick, string? Feed, int Fed)[] played = [("ArmorPercent", "RangedFireRate", 30), ("RangedFireRate", null, 0), ("RangedFireRate", null, 0), ("ReloadSpeed", null, 0), ("SkillCooldown", "SkillCooldown", 15), ("HealthRegen", null, 0), ("RangedFireRate", null, 0), ("SkillCooldown", null, 0),
    ("SkillCooldown", null, 0), ("RangedFireRate", null, 0), ("SkillCooldown", null, 0), ("SkillCooldown", null, 0), ("RangedFireRate", null, 0), ("RangedFireRate", null, 0), ("HealthRegen", null, 0), ("SkillCooldown", null, 0), ("ReloadSpeed", null, 0), ("ArmorPercent", null, 0), ("ArmorPercent", null, 0), ("ReloadSpeed", "ReloadSpeed", 16), ("HealthRegen", null, 0), ("ReloadSpeed", null, 0), ("ReloadSpeed", null, 0)];
int rolled = 701977536; bool offered = true; Dictionary<string, int> grown = [], eaten = [];
foreach ((string choice, string? feed, int fed) in played)
{
    if (feed != null) eaten[feed] = fed;
    lib.remnant2.analyzer.Model.Prism.Plan.PrismState now = new() { CurrentSeed = rolled, Slots = grown.Select(x => new lib.remnant2.analyzer.Model.Prism.PrismSlot { RowName = x.Key, Level = x.Value }).ToList(), Feed = eaten.Select(x => new lib.remnant2.analyzer.Model.Prism.PrismFeed { RowName = x.Key, FedLevel = x.Value }).ToList() };
    offered &= now.NextRoll.Any(x => x.RowName == choice); rolled = now.NextSeed; grown[choice] = grown.GetValueOrDefault(choice) + 1;
}
Check("23 levels played in the game end on the same seed", offered && rolled == -1893404913 && grown["RangedFireRate"] == 6, $"{rolled}");
Check("a prism without a seed gets no plan", Prisms.Plan(new("", 0, 0, 5000, 0, [], [], []), new Dictionary<string, int>(), ["ReloadSpeed"]) is { State: "new", Steps.Count: 0 });

// ---------- party files from strangers ----------
string Party(string player, string character) => $$"""{"kind":"{{PartyFile.KindName}}","format":1,"player":{{player}},"savedAt":"2026-01-01T00:00:00","character":{{character}}}""";
const string Html = "<img src=x onerror=alert(1)>";
string anItem = ids.First(), full = $$"""
    {"slot":99,"name":"{{Html}}","obtained":["{{anItem}}","{{anItem}}",null,"{{Html}}","../../x"],"levels":{"{{anItem}}":-5,"{{Html}}":9},"has":[null,"{{Html}}"],
    "progress":{"{{Html}}":1},"activeRoll":"{{Html}}","rolls":[null,{"mode":"{{Html}}","drops":[]},{"mode":"Campaign"},{"mode":"Campaign","difficulty":"{{Html}}","biomesLeft":2147483647,
    "places":[null,{"name":null},{"name":"{{Html}}","links":[null,"{{new string('x', 5000)}}"],"spots":[null,{"type":"{{Html}}","name":"a"},{"type":"boss","name":null}],"book":"{{Html}}","simulacrum":"done"},{"name":"{{Html}}"}],
    "drops":[null,{"item":null},{"item":"{{anItem}}","state":"{{Html}}"},{"item":"{{anItem}}","state":"open","place":"{{new string('x', 5000)}}"}]}]}
    """;
bool Rejected(string text) { try { PartyFile.Parse(text); return false; } catch (InvalidDataException) { return true; } }
string[] broken = ["", "null", "[]", "{}", "not json", "{\"kind\":", Party("\"A\"", "null"), Party("null", full), Party("\" ./. \"", full), Party("\"\\ud800\"", full), Party("\"A\"", "{}"),
    Party("\"A\"", "{\"obtained\":5,\"rolls\":[]}"), Party("\"A\"", new string('[', 5000)), new string(' ', PartyFile.MaxBytes + 1), Party("\"A\"", full).Replace("\"format\":1", "\"format\":2")];
Check("broken and oversized party files are refused", broken.All(Rejected), string.Join(", ", broken.Select((x, n) => (x, n)).Where(x => !Rejected(x.x)).Select(x => x.n)));
PartyFile odd = PartyFile.Parse(Party($"\"..\\\\{Html}\"", full));
RollState only = odd.Character.Rolls.Single();
Check("unknown values in a party file are dropped", odd.Character.Obtained.SequenceEqual([anItem]) && odd.Character.Levels.Single().Value == 0 && odd.Character.Has.Count == 0 && odd.Character.Progress.Count == 0
    && odd.Character.ActiveRoll == "Campaign" && odd.Character.Slot == 4 && only.BiomesLeft == 10 && only.Drops.Single().Place.Length == 80);
Place strange = only.Places!.Single();
Check("unknown values in the map of a party file are dropped", strange.Links.Single().Length == 80 && strange.Spots.Single() == new Spot("boss", "") && strange.Book == "" && strange.Simulacrum == "done" && strange.World == "" && strange.Stones.Count == 0 && strange.Vendors.Count == 0);
Check("archetypes keep their slash, and nothing else of a strange name", PartyFile.Parse(Party("\"A\"", full.Replace(Html, "Hunter / Gun:slinger"))).Character.Name == "Hunter / Gun slinger", PartyFile.Parse(Party("\"A\"", full.Replace(Html, "Hunter / Gun:slinger"))).Character.Name);
Check("a player name cannot be a path or a tag", !odd.Player.Any("\\/:*?\"<>|".Contains) && odd.Player.Length <= PartyFile.MaxName, odd.Player);
PartyStore store = new(Path.Combine(box, "party"));
foreach (string n in new[] { "CON", "nul" }) store.Add(Party($"\"{n}\"", full), "Me");
Check("names Windows reserves can join", store.List().Count == 2);
store.Remove("con");
Check("a partner can be removed", store.List().Single().Player == "nul");

// ---------- a shared folder that keeps the group up to date: every player is a copy of the app with its own store ----------
string meet = Path.Combine(box, "shared");
Directory.CreateDirectory(meet);
PartyFile Mine(string name, int day) => PartyFile.Parse(Party($"\"{name}\"", full).Replace("2026-01-01", $"2026-01-{day:00}"));
PartyStore atAlex = new(Path.Combine(box, "at-alex")), atSam = new(Path.Combine(box, "at-sam")), atKim = new(Path.Combine(box, "at-kim"));
PartySync.Result first = PartySync.Run(meet, "alex0001", Mine("Alex", 1), atAlex, []), second = PartySync.Run(meet, "sam00001", Mine("Sam", 1), atSam, []);
Check("the first player only writes", first is { Written: true, TooMany: false } && first.Changed.Count == 0 && first.Problems.Count == 0);
Check("the second player gets the first", second.Changed.SequenceEqual(["Alex"]) && atSam.List().Single().Player == "Alex");
Check("the first player gets the second", PartySync.Run(meet, "alex0001", Mine("Alex", 1), atAlex, []) is { Written: false } r1 && r1.Changed.SequenceEqual(["Sam"]));
Check("nothing happens when nothing changed", PartySync.Run(meet, "alex0001", Mine("Alex", 1), atAlex, []) is { Written: false, Changed.Count: 0 });
PartySync.Run(meet, "sam00001", Mine("Sam", 2), atSam, []);
Check("a new save arrives", PartySync.Run(meet, "alex0001", Mine("Alex", 1), atAlex, []).Changed.SequenceEqual(["Sam"]) && atAlex.List().Single().SavedAt.Day == 2);
atAlex.Add(Mine("Sam", 5).ToJson(), "Alex");
Check("an older file does not replace a newer one", PartySync.Run(meet, "alex0001", Mine("Alex", 1), atAlex, []).Changed.Count == 0 && atAlex.List().Single().SavedAt.Day == 5);
File.WriteAllText(Path.Combine(meet, "group half0001.floploot"), Mine("Half", 1).ToJson()[..200]);
File.WriteAllText(Path.Combine(meet, "holiday.floploot"), "not a party file");
PartySync.Result messy = PartySync.Run(meet, "alex0001", Mine("Alex", 1), atAlex, []);
Check("half-written and foreign files are named and skipped", messy.Problems.Count == 2 && messy.Seen.SequenceEqual(["Sam"]), string.Join(" | ", messy.Problems));
File.WriteAllText(Path.Combine(meet, "group half0001.floploot"), Mine("Kim", 1).ToJson());
Check("a file that was half there comes in later", PartySync.Run(meet, "alex0001", Mine("Alex", 1), atAlex, []).Changed.SequenceEqual(["Kim"]));
PartySync.Run(meet, "zed00001", Mine("Zed", 1), new PartyStore(Path.Combine(box, "at-zed")), []);
PartySync.Result four = PartySync.Run(meet, "new00001", Mine("New", 1), atKim, []);
Check("too many players: nobody is taken until the player chooses", four.TooMany && atKim.List().Count == 0 && four.Seen.Count == 4, string.Join(", ", four.Seen));
Check("the chosen ones are taken", PartySync.Run(meet, "new00001", Mine("New", 1), atKim, ["Zed", "sam"]).Changed.Order().SequenceEqual(["Alex", "Kim"]));
Check("two players with one name keep their own files", PartySync.Run(meet, "alex0002", Mine("alex", 1), new PartyStore(Path.Combine(box, "at-alex2")), ["Zed", "Kim", "New"]).Problems.Any(x => x.Contains("your own name"))
    && File.Exists(Path.Combine(meet, PartySync.FileName("alex0001"))) && File.Exists(Path.Combine(meet, PartySync.FileName("alex0002"))));
bool Throws<T>(Action run) where T : Exception { try { run(); return false; } catch (T) { return true; } }
Check("a missing folder says so and keeps the group", Throws<DirectoryNotFoundException>(() => PartySync.Run(Path.Combine(box, "gone"), "alex0001", Mine("Alex", 1), atAlex, [])) && atAlex.List().Count == 2);
Check("the id cannot be a path", Throws<ArgumentException>(() => PartySync.Run(meet, "../../x", Mine("Alex", 1), atAlex, [])));
Check("files of others are never touched", File.ReadAllText(Path.Combine(meet, "holiday.floploot")) == "not a party file" && Directory.GetFiles(meet).Length == 7, string.Join(", ", Directory.GetFiles(meet).Select(Path.GetFileName)));

// ---------- co-op: every player on every map must match what the save parser says with both real files ----------
if (args.Length > 1)
    foreach (string player in args)
        foreach (string host in args)
        {
            string mix = Directory.CreateTempSubdirectory().FullName;
            File.Copy(SaveReader.FindFiles(player)["profile"], Path.Combine(mix, "profile.sav"));
            for (int slot = 0; slot < 5; slot++) File.Copy(SaveReader.FindFiles(host)["save_0"], Path.Combine(mix, $"save_{slot}.sav"));
            CharacterState real = SaveReader.Read(mix, true).Characters[0], me = SaveReader.Read(player).Characters[0], owner = SaveReader.Read(host).Characters[0];
            PartyFile sent = PartyFile.Parse(new PartyFile(PartyFile.KindName, 1, "Host", DateTime.Now, owner).ToJson());
            foreach (RollState map in sent.Character.Rolls)
            {
                HashSet<string> blocked = Requirements.Blocked(map, me).Where(ids.Contains).ToHashSet();
                HashSet<string> parser = real.Rolls.Single(x => x.Mode == map.Mode).Drops.Where(x => (x.World != "Anywhere" || x.Place == Requirements.AnyTime) && x.State == "blocked").Select(x => x.Item).Where(ids.Contains).ToHashSet();
                parser.RemoveWhere(x => !blocked.Contains(x) && Requirements.HasAlternatives(x));      // the parser only looks at the first alternative
                HashSet<string> open = map.Drops.Where(x => x.World != "Anywhere" && x.State != "done" && !x.Personal).Select(x => x.Item).Where(x => ids.Contains(x) && !blocked.Contains(x) && !me.Obtained.Contains(x)).ToHashSet();
                var why = Requirements.Missing(map, me);
                Check("  every blocked item says what it needs", why.Values.All(x => x.Count > 0 && x.All(y => y.Count > 0 && y.All(z => ids.Contains(z.Id) || z.Text.Length > 2 && !z.Text.Contains('_') && !z.Text.Contains('\uFFFD')))),
                    string.Join("; ", why.Take(3).Select(x => $"{x.Key}: {string.Join(" OR ", x.Value.Select(y => string.Join(" + ", y.Select(z => z.Text))))}")));
                Check($"{me.Name} on the {map.Mode} of {owner.Name}", blocked.SetEquals(parser), $"{open.Count} to get, {blocked.Count} blocked. Differs: {string.Join(", ", blocked.Except(parser).Select(x => "+" + x).Concat(parser.Except(blocked).Select(x => "-" + x)))}");
            }
        }

if (args.Length > 0)
{
    SaveState s = SaveReader.Read(args[0]);
    PartyFile with = PartyFile.Create("A/b", s, 0, true), without = PartyFile.Parse(PartyFile.Create("A/b", s, 0, false).ToJson());
    Check("party file with map", with.Character.Rolls.Count > 0 && with.FileName(5).Contains("A b - ") && with.FileName(5).Contains("with map"), with.FileName(5));
    string[] lists = [.. s.Characters.SelectMany(x => x.Rolls).Select(r => string.Join(",", r.Drops.Where(d => d.Place == Requirements.AnyTime).Select(d => d.Item).Order()))];
    HashSet<string> wrong = s.Characters.SelectMany(c => c.Rolls.SelectMany(r => { var m = Requirements.Missing(r, c); return r.Drops.Where(d => ids.Contains(d.Item) && !d.Personal && d.State != "done" && d.Place != "Ready to craft" && (d.State == "blocked") != m.ContainsKey(d.Item)).Select(d => d.Item); })).ToHashSet();
    Check("the player's own list follows the same rules", wrong.Count == 0, string.Join(", ", wrong));
    Check("Any time items are the same on every map", lists.Distinct().Count() == 1 && lists[0].Length > 0);
    Check("loadouts hold known items with a sane level", s.Characters.All(c => (c.Loadouts ?? []).All(l => l.Count > 0 && l.All(g => g.Id.Length > 0 && g.Level is >= 0 and <= 255))), $"{s.Characters.Sum(c => c.Loadouts?.Count ?? 0)} loadouts");
    Check("loadouts never go into a party file", !with.ToJson().Contains("\"loadouts\":[") && PartyFile.Parse(with.ToJson()).Character.Loadouts == null && PartyFile.Parse(new PartyFile(PartyFile.KindName, 1, "A", DateTime.Now, s.Characters[0]).ToJson()).Character.Loadouts == null);
    Check("fragments and prisms never go into a party file", !with.ToJson().Contains("\"fragments\":{") && !with.ToJson().Contains("\"fed\":[") && !with.ToJson().Contains("\"prism\":["));
    Check("fragments fed to a prism count as found", s.Characters.All(c => c.Fed!.All(x => ids.Contains(x) && c.Obtained.Contains(x)) && c.Fragments!.Keys.All(c.Obtained.Contains)), string.Join("; ", s.Characters.Select(c => $"{c.Fragments!.Count} in the bag, fed: {string.Join(", ", c.Fed!)}")));
    Check("the prism is read", s.Characters.All(c => c.Prism!.All(x => x.Name != null && x.Level >= 0)), string.Join("; ", s.Characters.SelectMany(c => c.Prism!).Select(x => $"{x.Name} {x.Level} ({x.Id})")));
    Check("quest items are read", s.Characters.All(c => c.Rolls.All(x => x.Quests!.All(q => q.Name != "" && q.State is "open" or "done" or "held" && (q.State == "held") == (q.Place == "")))), string.Join("; ", s.Characters[0].Rolls.Select(x => $"{x.Mode}: {string.Join(", ", x.Quests!.Select(q => $"{q.Name} {q.State} {q.Place}"))}")));
    Check("quest items stay the same in a party file", JsonSerializer.Serialize(PartyFile.Parse(with.ToJson()).Character.Rolls.Select(x => x.Quests)) == JsonSerializer.Serialize(s.Characters[0].Rolls.Select(x => x.Quests)));
    Check("passed over counts stay at home", s.Characters[0].Passed!.Count > 0 && !with.ToJson().Contains("\"passed\":{"), $"{s.Characters[0].Passed!.Count}, most {string.Join(", ", s.Characters[0].Passed!.OrderByDescending(x => x.Value).Take(4))}");
    Check("challenges are read", s.Characters.All(c => c.Challenges!.Count == 24 && c.Challenges.All(x => x.Goal > 0 && x.Have >= 0 && x.Have <= x.Goal && x.Gives.Count > 0 && x.Gives.All(ids.Contains))),
        string.Join("; ", s.Characters[0].Challenges!.Where(x => x.Have < x.Goal).Select(x => $"{x.Have}/{x.Goal}")));
    Check("challenges stay the same in a party file", JsonSerializer.Serialize(PartyFile.Parse(with.ToJson()).Character.Challenges!.OrderBy(x => x.Id)) == JsonSerializer.Serialize(s.Characters[0].Challenges!.OrderBy(x => x.Id)));
    Check("made up challenges are dropped or corrected", Requirements.CheckUnlocks([new("<b>", 1, 1, [], ["x"], false), null!, new("AccountAward_FlopDodge", 9999, 5, ["<img>"], ["<img>"], false), new("AccountAward_FlopDodge", 1, 1, null!, null!, true), new("AccountAward_FinishCampaign_Veteran", -4, 1, ["<img>", null!], null!, false)]) is [{ Have: 100, Goal: 100, Left.Count: 0, Gives: ["Amulet_LetosAmulet"] }, { Have: 0, Goal: 5, Left.Count: 0, Gives.Count: 3 }]);
    Check("a file from before challenges has none", PartyFile.Parse((with with { Character = with.Character with { Challenges = null } }).ToJson()).Character.Challenges == null);
    Check("a challenge with every item bought is done", s.Characters.All(c => c.Challenges!.All(x => x.Have >= x.Goal || x.Shared || !x.Gives.All(c.Obtained.Contains))), string.Join(", ", s.Characters.SelectMany(c => c.Challenges!.Where(x => x.Have < x.Goal && !x.Shared && x.Gives.All(c.Obtained.Contains)).Select(x => x.Id))));
    Check("lit World Stones belong to their area", s.Characters.All(c => c.Rolls.All(r => r.Places!.All(p => p.Lit != null && p.Lit.All(p.Stones.Contains)) && r.Places!.Any(p => p.Lit!.Count > 0))), string.Join("; ", s.Characters.SelectMany(c => c.Rolls.Select(r => $"{c.Slot} {r.Mode} {r.Places!.Sum(p => p.Lit!.Count)}/{r.Places!.Sum(p => p.Stones.Distinct().Count())}"))));
    Check("the last World Stone is lit", s.Characters.All(c => c.Rolls.All(r => r.CurrentPlace == null || r.Places!.First(p => p.Name == r.CurrentPlace) is { } p && (p.Stones.Count == 0 || p.Lit!.Count > 0))));
    Check("worn gear is read and stays at home", s.Characters.All(c => c.Worn!.Count > 0) && !with.ToJson().Contains("\"worn\":["), string.Join("; ", s.Characters.Select(c => $"{c.Slot}: {string.Join(" ", c.Worn!.Select(x => $"{x.Id}{(x.Name == null ? "" : "=" + x.Name)} {x.Level}"))}")));
    foreach (CharacterState c in s.Characters.Where(x => x.Prisms!.Any(y => y.Slots.Count > 0)))
        foreach (PrismInfo p in c.Prisms!.Where(x => x.Slots.Count > 0))
        {
            PrismPlanned plan = Prisms.Plan(p, c.Fragments!, p.Slots.Where(x => Prisms.Parts.Value.First(y => y.Row == x.Row).Kind != "legendary").Select(x => x.Row).ToList());
            HashSet<string> parts = Prisms.Parts.Value.Select(x => x.Row).ToHashSet();
            Check($"a prism plan holds together ({p.Id})", (plan.State is "complete" or "partial" or "blocked" or "slow") && (plan.Steps.Count == 0 || plan.Steps[0].Feed.Count > 0 || p.Next.SequenceEqual(plan.Steps[0].Offer))
                && plan.Steps.All(x => x.Offer.Contains(x.Pick) && x.Offer.All(parts.Contains)) && plan.Steps.Sum(x => x.Cost) == plan.Cost, $"{plan.State} {plan.Reason}, level {p.Level}, {plan.Steps.Count} steps, {plan.Cost} experience");
        }
    Check("a prism goal that cannot exist is refused", s.Characters.SelectMany(c => c.Prisms!.Take(1).Select(p => Prisms.Plan(p, c.Fragments!, ["FireRateReloadSpeed", "ReloadSpeed"]))).All(x => x is { State: "goal", Reason: "SingleIsFusionPart" }));
    PrismPlanned Dead(List<Segment> slots, params string[] goal) => Prisms.Plan(new("", 1, 0, 0, 1, slots, [], []), new Dictionary<string, int>(), goal);
    Check("a dead end says why, in a word the page knows", Dead([new("RangedDamageIdealRange", 1)], "RangedDamage") is { State: "blocked", Reason: "AbsorbedPart" } && Dead([new("SkillCooldown", 1), new("HealthFlat", 1), new("ArmorFlat", 1), new("CastSpeed", 1)], "WeakspotDamage", "MeleeDamage") is { State: "blocked", Reason: "ExcessWildcards" });
    PrismInfo last = new("", 14, 0, 0, 1, [new("SkillCooldown", 10), new("FireRateReloadSpeed", 1), new("RangedDamageIdealRange", 2), new("DamageReductionArmorPercent", 1)], [], []);
    List<string>[] gaps = Enumerable.Range(1, 40).Select(seed => Prisms.Plan(last with { Seed = seed }, new Dictionary<string, int>(), ["FireRateReloadSpeed", "HealthRegenSkillCooldown", "DamageReductionArmorPercent", "RangedDamageIdealRange"])).Where(x => x.State == "none").Select(x => x.Missing).ToArray();
    Check("no way found names the fragment that is missing", gaps.Any(x => x.SequenceEqual(["HealthRegen"])) && gaps.All(x => x.Count == 0 || x.SequenceEqual(["HealthRegen"])), $"{gaps.Count(x => x.Count > 0)} of {gaps.Length}");
    Check("every prism part has a name", Prisms.Parts.Value.All(x => x.Name.Length > 0 && (x.Kind != "single" || x.Id.StartsWith("RelicFragment_"))), $"{Prisms.Parts.Value.Count}: {string.Join(", ", Prisms.Parts.Value.GroupBy(x => x.Kind).Select(x => $"{x.Count()} {x.Key}"))}");
    Check("a Blood Moon needs an altar on the map", s.Characters.All(c => c.Rolls.All(r => (r.Moon != null) == r.Places!.Any(p => p.BloodMoon))), string.Join(", ", s.Characters.SelectMany(c => c.Rolls.Select(r => $"{c.Slot} {r.Mode} {r.Moon?.Chance}"))));
    Check("the tree is within its stages", s.Characters.All(c => c.Tree is null or { Stage: >= 0 and <= 6 } && (c.Tree is not { Stage: >= 4 } || c.Tree.Fruit) && !(c.Tree?.At > s.SavedAt.ToLocalTime().AddMinutes(1))), string.Join(", ", s.Characters.Select(c => $"{c.Tree}")));
    Check("prisms, tree and moon stay at home", !with.ToJson().Contains("\"seed\"") && !with.ToJson().Contains("\"picked\"") && !with.ToJson().Contains("\"chance\""));
    Check("materials, levels and achievements are read and stay at home", s.Characters.All(c => c.Facts is { Feats.Count: 65 } f && f.Materials.All(m => m.Count > 0 && m.Name.Length > 0) && f.Bag.Keys.All(ids.Contains) && f.Levels.Keys.All(ids.Contains) && f.Log.Count > 50 && f.Log.All(x => !x.Name.Contains('\uFFFD') && x.Name.Length > 0) && f.Feats.All(x => x.Have <= x.Goal && x.Text.Length > 0) && c.Rolls.All(r => r.Hours >= 0)) && !with.ToJson().Contains("\"materials\"") && !with.ToJson().Contains("\"feats\"") && !Regex.IsMatch(with.ToJson(), "\"hours\":[0-9]") && PartyFile.Parse(with.ToJson()).Character.Facts == null, string.Join("; ", s.Characters.Select(c => $"{c.Slot}: {c.Facts!.Materials.Count} materials, {c.Facts.Feats.Count(x => x.Have == x.Goal)} achievements, {c.Facts.Log.Count(x => x.Done)} of {c.Facts.Log.Count} finished, {c.Facts.Cass.Count} at Cass")));
    Dictionary<string, string> prince = ItemDb.Db.First(x => x.GetValueOrDefault("Type") == "challenge" && x.GetValueOrDefault("DropReference") == "Quest_Miniboss_RedPrince"), drop = ItemDb.Db.First(x => x.ContainsKey("Material") && x["DropReference"].StartsWith("Quest_Boss_"));
    HashSet<string> Beaten(string[] kills, string[] own) => Facts.Beaten(kills.ToHashSet(), own.ToHashSet());
    Check("a kill count or the material of a boss says it is beaten, paying the Red Prince does not", Beaten([prince["Id"]], []).SetEquals(["Quest_Miniboss_RedPrince"]) && Beaten([], [drop["Material"] + "_C"]).Contains(drop["DropReference"]) && Beaten([], ["Material_BloodySteelSplinter_C", "Mod_BloodDraw_C"]).Count == 0 && Beaten([], []).Count == 0);
    Check("a starting weapon does not say where the player was", Facts.Starting.All(i => ItemDb.Db.Any(x => x["Id"] == i && x["DropReference"].StartsWith("Quest_"))) && s.Characters.All(c => c.Facts!.Log.All(x => !Facts.Starting.Contains(x.Item))) && s.Characters.Any(c => c.Facts!.Log.Any(x => x.Item.Length > 0)), string.Join(", ", s.Characters.Select(c => $"{c.Slot}: {c.Facts!.Log.Count(x => x.Item.Length > 0)} other items")));
    Check("bosses from other sessions stay at home", s.Characters.All(c => c.Facts!.Log.All(x => x.Item.Length == 0 || ids.Contains(x.Item))) && !with.ToJson().Contains("\"elsewhere\""));
    Check("the map stays the same in a party file", JsonSerializer.Serialize(PartyFile.Parse(with.ToJson()).Character.Rolls.Select(x => x.Places)) == JsonSerializer.Serialize(s.Characters[0].Rolls.Select(x => x.Places)));
    Check("party file without map", without.Character.Rolls.Count == 0 && without.Character.Obtained.SequenceEqual(with.Character.Obtained) && without.FileName(5).Contains("items only"));
    foreach (CharacterState c in s.Characters)
    {
        int have = c.Obtained.Count(ids.Contains);
        Check($"reads {c.Name}", have > 0, $"{have} of {ids.Count} obtained, active: {c.ActiveRoll}");
        foreach (RollState r in c.Rolls)
        {
            Dictionary<string, Place> places = r.Places!.ToDictionary(x => x.Name);                 // throws when two areas share a name
            string[] odds = [.. places.Values.SelectMany(p => p.Links.Where(l => !places.TryGetValue(l, out Place? q) || q.World != p.World).Select(l => $"{p.Name} > {l}"))];
            Check($"  every link on the map of the {r.Mode} leads to an area of the same world", places.Count > 1 && odds.Length == 0, $"{places.Count} areas. {string.Join(", ", odds)}");
            Check("  the current area is on the map", r.CurrentPlace == null || places.ContainsKey(r.CurrentPlace));
            string[] lost = [.. r.Drops.Where(d => d.World != "Anywhere" && !places.ContainsKey(d.Place)).Select(d => d.Place).Distinct()];
            Check("  every area with items is on the map", lost.Length == 0, string.Join(", ", lost));
            var missing = r.Drops.Where(x => ids.Contains(x.Item) && !c.Obtained.Contains(x.Item)).ToArray();
            Console.WriteLine($"     {r.Mode} ({r.Difficulty}), at {r.CurrentPlace}: " +
                string.Join(", ", missing.GroupBy(x => x.State).Select(g => $"{g.Select(x => x.Item).Distinct().Count()} {g.Key}")));
        }
    }

    string before = Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(File.ReadAllBytes(SaveReader.FindFiles(args[0])["profile"])));
    SaveReader.Read(args[0]);
    Check("the save is left untouched", before == Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(File.ReadAllBytes(SaveReader.FindFiles(args[0])["profile"]))));
}
// ---------- a save with an unfinished character: made from a real one by emptying what the game writes last ----------
if (args.Length > 0)
{
    string half = Directory.CreateTempSubdirectory().FullName;
    Dictionary<string, string> from = SaveReader.FindFiles(args[0]);
    foreach ((string name, string path) in from.Where(x => x.Key == "profile" || x.Key.StartsWith("save_"))) File.Copy(path, Path.Combine(half, name + ".sav"));
    var profile = lib.remnant2.saves.Model.SaveFile.Read(from["profile"]);
    var places = ((lib.remnant2.saves.Model.Properties.ArrayProperty)profile.SaveData.Objects[0].Properties!.Lookup["Characters"].Value!).Items.Cast<lib.remnant2.saves.Model.Properties.ObjectProperty>().ToList();
    int free = places.FindIndex(x => x.ClassName == null);
    if (free > 0)
    {
        SaveState whole = SaveReader.Read(args[0]);
        places[free].ObjectIndex = places[0].ObjectIndex;                     // a character whose world file is missing
        lib.remnant2.saves.Model.SaveFile.Write(Path.Combine(half, "profile.sav"), profile);
        File.WriteAllBytes(Path.Combine(half, $"save_{free}.sav"), File.ReadAllBytes(from["profile"]));   // and one that cannot be parsed
        SaveState rest = SaveReader.Read(half);
        Check("one broken character does not hide the others", rest.Unread.SequenceEqual([.. whole.Unread, free]) && JsonSerializer.Serialize(rest.Characters) == JsonSerializer.Serialize(whole.Characters), $"left out: {string.Join(", ", rest.Unread.Select(x => x + 1))}");
    }
}
Console.WriteLine(failed == 0 ? "All checks passed." : $"{failed} failed.");
return failed;

internal class Fake(Func<string, byte[]?> answer) : HttpMessageHandler
{
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken stop) =>
        Task.FromResult(answer(request.RequestUri!.ToString()) is { } body
            ? new HttpResponseMessage { Content = new ByteArrayContent(body) }
            : new HttpResponseMessage(System.Net.HttpStatusCode.NotFound));
}
