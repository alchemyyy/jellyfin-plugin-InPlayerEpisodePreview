using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Primitives;
using Microsoft.Net.Http.Headers;

namespace Namo.Plugin.InPlayerEpisodePreview.Helpers;

/// <summary>
/// Adds the plugin's script tag to Jellyfin Web's <c>index.html</c> as it is served, so the file on disk stays untouched.
/// It composes with other rewriting middleware: it calls the next layer once, asks it for the complete uncompressed page,
/// and replaces the validators of the response it changes.
/// </summary>
/// <param name="next">The next middleware.</param>
/// <param name="getBaseUrl">Returns the server base URL.</param>
/// <param name="logger">The logger.</param>
public sealed class IndexHtmlMiddleware(
    RequestDelegate next,
    Func<string> getBaseUrl,
    ILogger<IndexHtmlMiddleware> logger)
{
    private static readonly UTF8Encoding StrictUtf8 = new(encoderShouldEmitUTF8Identifier: false, throwOnInvalidBytes: true);
    private static readonly byte[] Utf8ByteOrderMark = [0xEF, 0xBB, 0xBF];

    /// <summary>
    /// Runs the next layer and rewrites its response to a GET of the web client's page.
    /// </summary>
    /// <param name="context">The request context.</param>
    /// <returns>A task that completes when the response is written.</returns>
    public async Task InvokeAsync(HttpContext context)
    {
        string? baseUrl = null;
        try
        {
            if (HttpMethods.IsGet(context.Request.Method))
            {
                string candidate = getBaseUrl() ?? string.Empty;
                if (IsIndexPath(candidate, context.Request.Path.Value))
                    baseUrl = candidate;
            }
        }
        catch (Exception e)
        {
            logger.LogError(e, "InPlayerEpisodePreview could not read the base URL; serving the page unchanged");
        }

        if (baseUrl is null)
        {
            await next(context).ConfigureAwait(false);
            return;
        }

        // Inner 304s, ranges and encodings would describe the unmodified file, so inner layers must send all of it as plain text
        IHeaderDictionary requestHeaders = context.Request.Headers;
        StringValues ifNoneMatch = requestHeaders.IfNoneMatch;
        requestHeaders.Remove(HeaderNames.AcceptEncoding);
        requestHeaders.Remove(HeaderNames.IfNoneMatch);
        requestHeaders.Remove(HeaderNames.IfModifiedSince);
        requestHeaders.Remove(HeaderNames.IfMatch);
        requestHeaders.Remove(HeaderNames.IfUnmodifiedSince);
        requestHeaders.Remove(HeaderNames.IfRange);
        requestHeaders.Remove(HeaderNames.Range);

        HttpResponse response = context.Response;
        Stream originalBody = response.Body;
        using MemoryStream bufferedBody = new();
        response.Body = bufferedBody;
        try
        {
            await next(context).ConfigureAwait(false);
        }
        finally
        {
            response.Body = originalBody;
        }

        byte[] innerContent = bufferedBody.ToArray();
        byte[]? rewrittenContent = null;
        try
        {
            rewrittenContent = Rewrite(response, innerContent, baseUrl);
        }
        catch (Exception e)
        {
            logger.LogError(e, "InPlayerEpisodePreview could not add its script to {RequestPath}", context.Request.Path.Value);
        }

        if (rewrittenContent is null)
        {
            await originalBody.WriteAsync(innerContent, context.RequestAborted).ConfigureAwait(false);
            return;
        }

        string etag = ComputeETag(rewrittenContent);
        IHeaderDictionary responseHeaders = response.Headers;
        responseHeaders.Remove(HeaderNames.LastModified);
        responseHeaders.Remove(HeaderNames.AcceptRanges);
        responseHeaders.ETag = etag;
        responseHeaders.CacheControl = "no-cache";
        if (MatchesIfNoneMatch(ifNoneMatch, etag))
        {
            response.StatusCode = StatusCodes.Status304NotModified;
            response.ContentLength = null;
            return;
        }

        response.ContentLength = rewrittenContent.Length;
        await originalBody.WriteAsync(rewrittenContent, context.RequestAborted).ConfigureAwait(false);
    }

    /// <summary>
    /// Matches <c>{baseUrl}/web/</c> and <c>{baseUrl}/web/index.html</c>.
    /// </summary>
    /// <param name="baseUrl">The server base URL.</param>
    /// <param name="requestPath">The request path, which includes the base URL.</param>
    /// <returns><c>true</c> for a request of the web client's page.</returns>
    public static bool IsIndexPath(string baseUrl, string? requestPath)
    {
        if (string.IsNullOrEmpty(requestPath) || !requestPath.StartsWith(baseUrl, StringComparison.OrdinalIgnoreCase))
            return false;

        ReadOnlySpan<char> pagePath = requestPath.AsSpan(baseUrl.Length);
        return pagePath.Equals("/web/", StringComparison.OrdinalIgnoreCase)
            || pagePath.Equals("/web/index.html", StringComparison.OrdinalIgnoreCase);
    }

    private static byte[]? Rewrite(HttpResponse response, byte[] content, string baseUrl)
    {
        // A text rewrite would corrupt an encoded body, so anything but a plain 200 passes through
        if (response.StatusCode != StatusCodes.Status200OK || !StringValues.IsNullOrEmpty(response.Headers.ContentEncoding))
            return null;

        string text;
        int start = content.AsSpan().StartsWith(Utf8ByteOrderMark) ? Utf8ByteOrderMark.Length : 0;
        try
        {
            text = StrictUtf8.GetString(content, start, content.Length - start);
        }
        catch (DecoderFallbackException)
        {
            return null;
        }

        string? rewritten = IndexHtmlInjector.Inject(text, baseUrl);
        return rewritten is null ? null : StrictUtf8.GetBytes(rewritten);
    }

    private static string ComputeETag(ReadOnlySpan<byte> content)
    {
        Span<byte> hash = stackalloc byte[SHA256.HashSizeInBytes];
        SHA256.HashData(content, hash);
        return "\"" + Convert.ToHexStringLower(hash[..8]) + "\"";
    }

    private static bool MatchesIfNoneMatch(StringValues ifNoneMatch, string etag)
    {
        if (StringValues.IsNullOrEmpty(ifNoneMatch) || !EntityTagHeaderValue.TryParseList(ifNoneMatch, out IList<EntityTagHeaderValue>? clientTags))
            return false;

        EntityTagHeaderValue currentTag = new(etag);
        foreach (EntityTagHeaderValue clientTag in clientTags)
        {
            if (clientTag.Equals(EntityTagHeaderValue.Any) || clientTag.Compare(currentTag, useStrongComparison: false))
                return true;
        }

        return false;
    }
}
