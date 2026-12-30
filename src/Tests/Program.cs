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
Check("a player name cannot be a path or a tag", !odd.Player.Any("\\/:*?\"<>|".Contains) && odd.Player.Length <= PartyFile.MaxName, odd.Player);
PartyStore store = new(Path.Combine(box, "party"));
foreach (string n in new[] { "CON", "nul" }) store.Add(Party($"\"{n}\"", full), "Me");
Check("names Windows reserves can join", store.List().Count == 2);
store.Remove("con");
Check("a partner can be removed", store.List().Single().Player == "nul");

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
