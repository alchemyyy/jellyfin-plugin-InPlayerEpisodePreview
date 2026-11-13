using System.Reflection;
using System.Text.RegularExpressions;

namespace Namo.Plugin.InPlayerEpisodePreview.Helpers;

/// <summary>
/// Builds the plugin's script tag and puts it into Jellyfin Web's page.
/// </summary>
public static partial class IndexHtmlInjector
{
    private const string BodyEndTag = "</body>";

    private static readonly string VersionTag = Assembly.GetExecutingAssembly().GetName().Version?.ToString() ?? "1.0.0.0";

    /// <summary>
    /// Removes every existing script tag of the plugin from the page and inserts the current one before the last <c>&lt;/body&gt;</c>.
    /// </summary>
    /// <param name="contents">The served page.</param>
    /// <param name="baseUrl">The server base URL, with or without slashes.</param>
    /// <returns>The rewritten page, or <c>null</c> when the page has no body end tag.</returns>
    public static string? Inject(string contents, string? baseUrl)
    {
        if (contents.LastIndexOf(BodyEndTag, StringComparison.OrdinalIgnoreCase) < 0)
            return null;

        string cleaned = ScriptTagRegex().Replace(contents, string.Empty);
        int bodyEnd = cleaned.LastIndexOf(BodyEndTag, StringComparison.OrdinalIgnoreCase);
        return bodyEnd < 0 ? null : cleaned.Insert(bodyEnd, GetScriptElement(baseUrl));
    }

    /// <summary>
    /// Builds the plugin's script tag.
    /// </summary>
    /// <param name="baseUrl">The server base URL, with or without slashes.</param>
    /// <returns>The script element.</returns>
    public static string GetScriptElement(string? baseUrl)
    {
        string trimmed = baseUrl?.Trim().Trim('/') ?? string.Empty;
        string basePath = trimmed.Length == 0 ? string.Empty : "/" + trimmed;
        return $"<script plugin=\"InPlayerEpisodePreview\" version=\"{VersionTag}\" src=\"{basePath}/InPlayerPreview/ClientScript?v={ClientScript.Hash}\" defer></script>";
    }

    [GeneratedRegex("<script plugin=\"InPlayerEpisodePreview\".*?></script>", RegexOptions.CultureInvariant)]
    private static partial Regex ScriptTagRegex();
}
