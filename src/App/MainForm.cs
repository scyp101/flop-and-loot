using System.Diagnostics;
using System.Text.Json;
using FlopAndLoot.Core;
using Microsoft.VisualBasic.FileIO;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace FlopAndLoot;

/// <summary>A window that shows the page in wwwroot and answers its calls (see host-app.js).</summary>
internal class MainForm : SeamlessForm
{
    private const string PageHost = "flop-and-loot.example";
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private static readonly string AppFolder = AppContext.BaseDirectory;

    private readonly WebView2 _page = new() { Dock = DockStyle.Fill };
    private readonly Settings _settings = Settings.Load();
    private readonly Version _version = typeof(MainForm).Assembly.GetName().Version!;
    private readonly Updater _updater;
    private PartyStore _party = new(Path.Combine(Settings.Home, "party"));
    private Update? _update;
    private SaveState? _state;

    public MainForm()
    {
        _updater = new Updater(new HttpClient { Timeout = TimeSpan.FromMinutes(10) }, _version);
        Text = Settings.Title;
        Icon = Icon.ExtractAssociatedIcon(Environment.ProcessPath!);
        MinimumSize = new Size(720, 520);
        PlaceWindow();
        _page.DefaultBackgroundColor = BackColor;                             // no white flash before the page shows
        Controls.Add(_page);
        Load += async (_, _) => await OpenPage();
        FormClosing += (_, _) => RememberWindow();
        SizeChanged += (_, _) => Post(new { maximized = WindowState == FormWindowState.Maximized });
    }

    /// <summary>Where it was last time, if that is still on a screen. Otherwise most of the main screen.</summary>
    private void PlaceWindow()
    {
        StartPosition = FormStartPosition.Manual;
        Rectangle area = Screen.PrimaryScreen!.WorkingArea;
        Size size = new(Math.Clamp(area.Width * 85 / 100, MinimumSize.Width, 1900), Math.Clamp(area.Height * 90 / 100, MinimumSize.Height, 1300));
        Bounds = _settings.Window is { } w && Screen.AllScreens.Any(x => x.WorkingArea.Contains(w.X + w.Width / 2, w.Y + 20))
            ? w : new Rectangle(new Point(area.X + (area.Width - size.Width) / 2, area.Y + (area.Height - size.Height) / 2), size);
        if (_settings.Maximized) WindowState = FormWindowState.Maximized;
    }

    private void RememberWindow()
    {
        _settings.Maximized = WindowState == FormWindowState.Maximized;
        _settings.Window = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
        try { _settings.Save(); } catch (IOException) { }
    }

    private static bool Installed => File.Exists(Path.Combine(AppFolder, "uninstall.exe"));

    private async Task OpenPage()
    {
        try
        {
            CoreWebView2Environment env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Settings.Home, "WebView2"));
            await _page.EnsureCoreWebView2Async(env);
        }
        catch (WebView2RuntimeNotFoundException)
        {
            if (MessageBox.Show("This app needs the Microsoft Edge WebView2 Runtime. Open the download page?", Text, MessageBoxButtons.YesNo) == DialogResult.Yes)
                OpenLink("https://developer.microsoft.com/microsoft-edge/webview2/");
            Close();
            return;
        }
        CoreWebView2 web = _page.CoreWebView2;
        web.Settings.AreDefaultContextMenusEnabled = false;
        web.Settings.IsStatusBarEnabled = false;
        try { web.Settings.IsNonClientRegionSupportEnabled = true; }          // lets the page header drag the window
        catch (NotImplementedException) { }                                   // WebView2 Runtime from before 2024: everything else still works
        string page = Path.Combine(AppFolder, "wwwroot");
#if DEBUG
        string source = Path.GetFullPath(Path.Combine(AppFolder, "../../../wwwroot"));      // the page in the source folder: F5 shows a change
        if (Directory.Exists(source)) page = source;
        await web.AddScriptToExecuteOnDocumentCreatedAsync("addEventListener('DOMContentLoaded', () => document.querySelector('h1')?.append(' Dev'))");
#endif
        web.SetVirtualHostNameToFolderMapping(PageHost, page, CoreWebView2HostResourceAccessKind.Deny);
        web.NewWindowRequested += (_, e) => { e.Handled = true; OpenLink(e.Uri); };
        web.NavigationStarting += (_, e) =>
        {
            if (e.Uri.StartsWith($"https://{PageHost}/")) return;
            e.Cancel = true;                                                  // the page itself never leaves
            if (e.IsUserInitiated) OpenLink(e.Uri);
        };
        web.WebMessageReceived += (_, e) => Received(e.WebMessageAsJson);
        web.Navigate($"https://{PageHost}/index.html");
    }

    private async void Received(string json)
    {
        using JsonDocument message = JsonDocument.Parse(json);
        int id = message.RootElement.GetProperty("id").GetInt32();
        string op = message.RootElement.GetProperty("op").GetString()!;
        string[] a = message.RootElement.GetProperty("args").EnumerateArray().Select(x => x.GetString()!).ToArray();
        await Task.Yield();                                                   // dialogs must not open inside a WebView2 event
        try { Post(new { id, result = await Answer(op, a) }); }
        catch (Exception e) { Post(new { id, error = e.Message }); }
    }

    private PrismPlanned Plan(int character, int prism, string[] goal)
    {
        CharacterState me = (_state ?? throw new InvalidOperationException("Load your save first.")).Characters[character];
        return Prisms.Plan(me.Prisms![prism], me.Fragments!, goal);
    }

    private async Task<object?> Answer(string op, string[] a) => op switch
    {
        "readdir" => await Task.Run(() => FileActions.Readdir(a[0])),
        "stat" => await Task.Run(() => FileActions.Stat(a[0])),
        "exists" => await Task.Run(() => FileActions.Exists(a[0])),
        "read" => _state = await Task.Run(() => SaveReader.Read(FileActions.Full(a[0]))),
        "gameRunning" => await Task.Run(() => Process.GetProcesses().Any(x => x.ProcessName.StartsWith("Remnant2", StringComparison.OrdinalIgnoreCase))),
        "mkdir" => await Do(() => FileActions.Mkdir(a[0])),
        "copyFile" => await Do(() => FileActions.CopyFile(a[0], a[1])),
        "rename" => await Do(() => FileActions.Rename(a[0], a[1])),
        "trash" => await Do(() => Trash(a[0])),
        "reveal" => await Do(() => Process.Start(new ProcessStartInfo(FileActions.Existing(a[0]) + Path.DirectorySeparatorChar) { UseShellExecute = true })),
        "browse" => Browse(a[0]),
        "about" => new { version = _version.ToString(3), installed = Installed, autoUpdate = _settings.AutoUpdate, triedUpdate = _settings.TriedUpdate, backups = Settings.Backups },
        "profile" => UseProfile(a[0]),
        "autoUpdate" => await Do(() => { _settings.AutoUpdate = a[0] == "true"; _settings.Save(); }),
        "checkUpdate" => _update = await _updater.Check(),
        "getUpdate" => await GetUpdate(),
        "partyList" => await Task.Run(_party.List),
        "partyAdd" => await Task.Run(() => _party.Add(a[0], a[1])),
        "partyRemove" => await Do(() => _party.Remove(a[0])),
        "partyExport" => Export(a[0], int.Parse(a[1]), int.Parse(a[2]), a[3] == "true"),
        "partyBlocked" => await Task.Run(() => Blocked(a[0], a[1], int.Parse(a[2]))),
        "partySync" => await Task.Run(() => Sync(a[0], a[1], a[2], int.Parse(a[3]), a[4] == "true", a[5].Split('\n', StringSplitOptions.RemoveEmptyEntries))),
        "prismParts" => await Task.Run(() => Prisms.Parts.Value),
        "prismPlan" => await Task.Run(() => Plan(int.Parse(a[0]), int.Parse(a[1]), a[2].Split('\n', StringSplitOptions.RemoveEmptyEntries))),
        "saveText" => SaveText(a[0], a[1]),
        "window" => Window(a[0]),
        _ => throw new ArgumentException($"Unknown call: {op}"),
    };

    /// <summary>Each profile of the page has its own co-op group. The first one, "", keeps the folder from before there were profiles.</summary>
    private object? UseProfile(string id)
    {
        if (!System.Text.RegularExpressions.Regex.IsMatch(id, "^[a-z0-9]{0,16}$")) throw new ArgumentException("Unknown profile.");
        _party = new PartyStore(Path.Combine(Settings.Home, id == "" ? "party" : "party-" + id));
        return null;
    }

    /// <summary>Writes the player's file to the shared folder and takes the others' files from it.</summary>
    private PartySync.Result Sync(string folder, string id, string name, int character, bool maps, string[] skip)
    {
        PartyFile file = PartyFile.Create(name, _state ?? throw new InvalidOperationException("Load your save first."), character, maps);
        if (file.Player == "") throw new InvalidOperationException("Enter your name first.");
        return PartySync.Run(FileActions.Full(folder), id, file, _party, skip);
    }

    /// <summary>Asks where to save the player's party file. Returns the file name, or null when the player cancels.</summary>
    private string? Export(string name, int character, int items, bool maps)
    {
        PartyFile file = PartyFile.Create(name, _state ?? throw new InvalidOperationException("Load your save first."), character, maps);
        if (file.Player == "") throw new InvalidOperationException("Enter your name first.");
        using SaveFileDialog dialog = new()
        {
            FileName = file.FileName(items), DefaultExt = PartyFile.Extension, AddExtension = true,
            Filter = $"Flop & Loot party file|*{PartyFile.Extension}", Title = "Save your party file",
        };
        if (dialog.ShowDialog(this) != DialogResult.OK) return null;
        File.WriteAllText(dialog.FileName, file.ToJson());
        return Path.GetFileName(dialog.FileName);
    }

    /// <summary>For each player, the items they cannot get yet on one map, and what each one still asks for. "" stands for the player of this app.</summary>
    private Dictionary<string, Dictionary<string, List<List<Need>>>> Blocked(string owner, string mode, int character)
    {
        CharacterState me = (_state ?? throw new InvalidOperationException("Load your save first.")).Characters[character];
        List<PartyFile> partners = _party.List();
        CharacterState host = owner == "" ? me : partners.First(x => x.Player == owner).Character;
        RollState map = host.Rolls.First(x => x.Mode == mode);
        Dictionary<string, Dictionary<string, List<List<Need>>>> blocked = new() { [""] = Requirements.Missing(map, me) };
        foreach (PartyFile p in partners) blocked[p.Player] = Requirements.Missing(map, p.Character);
        return blocked;
    }

    /// <summary>Asks where to save a small text file that the page made, such as a build. Returns the file name, or null when the player cancels.</summary>
    private string? SaveText(string name, string text)
    {
        if (text.Length > 20_000_000) throw new InvalidDataException("That is too much for one file.");
        string extension = Path.GetExtension(name);
        if (extension is not (".flopbuild" or ".flopprofile")) throw new ArgumentException("Unknown file type.");
        using SaveFileDialog dialog = new()
        {
            FileName = PartyFile.CleanName(Path.GetFileNameWithoutExtension(name), 80) + extension, DefaultExt = extension, AddExtension = true,
            Filter = $"Flop & Loot file|*{extension}", Title = "Save as",
        };
        if (dialog.ShowDialog(this) != DialogResult.OK) return null;
        File.WriteAllText(dialog.FileName, text);
        return Path.GetFileName(dialog.FileName);
    }

    private object? Window(string what)
    {
        if (what == "min") WindowState = FormWindowState.Minimized;
        else if (what == "max") WindowState = WindowState == FormWindowState.Maximized ? FormWindowState.Normal : FormWindowState.Maximized;
        else if (what == "close") BeginInvoke(Close);
        else if (what.StartsWith('#')) BackColor = ColorTranslator.FromHtml(what);          // the header color, for the thin top edge
        return new { maximized = WindowState == FormWindowState.Maximized };
    }

    private static Task<object?> Do(Action action) => Task.Run(object? () => { action(); return null; });

    private static void Trash(string path)
    {
        if (!FileActions.IsBackup(path)) throw new UnauthorizedAccessException("Only backup folders can be removed.");
        FileSystem.DeleteDirectory(FileActions.Full(path), UIOption.OnlyErrorDialogs, RecycleOption.SendToRecycleBin);
    }

    private string? Browse(string from)
    {
        using FolderBrowserDialog dialog = new();
        try { if (from != "" && Directory.Exists(FileActions.Full(from))) dialog.InitialDirectory = FileActions.Full(from); }
        catch (ArgumentException) { }                                         // half-typed path: open the default place
        return dialog.ShowDialog(this) == DialogResult.OK ? dialog.SelectedPath : null;
    }

    /// <summary>Installed copies update in place. A copy that was not installed only gets the download page, since it has no installer.</summary>
    private async Task<object?> GetUpdate()
    {
        Update update = _update ?? throw new InvalidOperationException("Check for updates first.");
        if (!Installed) { OpenLink(update.Page); return null; }
        string setup = await _updater.Download(update, Path.Combine(Path.GetTempPath(), "flop-and-loot-update"), percent => Post(new { progress = percent }));
        _settings.TriedUpdate = update.Version;
        _settings.Save();
        // NSIS wants /D last and without quotes, even when the path has spaces.
        Process.Start(new ProcessStartInfo(setup, $"/S /RELAUNCH /D={Path.TrimEndingDirectorySeparator(AppFolder)}") { UseShellExecute = false });
        BeginInvoke(Close);
        return null;
    }

    private void Post(object message)
    {
        if (IsDisposed || !IsHandleCreated) return;
        string json = JsonSerializer.Serialize(message, Json);
        BeginInvoke(() => _page.CoreWebView2?.PostWebMessageAsJson(json));
    }

    private static void OpenLink(string url)
    {
        if (Uri.TryCreate(url, UriKind.Absolute, out Uri? u) && u.Scheme == Uri.UriSchemeHttps)
            Process.Start(new ProcessStartInfo(u.AbsoluteUri) { UseShellExecute = true });
    }
}
